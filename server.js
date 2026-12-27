
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { fal } from "@fal-ai/client";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 10000;

app.use(cors({
  origin: process.env.APP_ORIGIN || true
}));
app.use(express.json({ limit: "10mb" }));

// Secure fal.ai configuration
if (process.env.FAL_KEY) {
  fal.config({
    credentials: process.env.FAL_KEY
  });
}

const VIDEO_MODEL =
  process.env.FAL_VIDEO_MODEL ||
  "fal-ai/minimax/video-01/image-to-video";

// Health check
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    service: "Facebook Reels AI Factory",
    adapter: "External I2V",
    falConfigured: Boolean(process.env.FAL_KEY),
    timestamp: new Date().toISOString()
  });
});

// Submit image-to-video job
app.post("/api/video/generate", async (req, res) => {
  try {
    if (!process.env.FAL_KEY) {
      return res.status(503).json({
        error: "FAL_KEY is not configured"
      });
    }

    const { image_url, prompt } = req.body;

    if (!image_url || !prompt) {
      return res.status(400).json({
        error: "image_url and prompt are required"
      });
    }

    const image = new URL(image_url);

    if (image.protocol !== "https:") {
      return res.status(400).json({
        error: "Image URL must use HTTPS"
      });
    }

    const job = await fal.queue.submit(VIDEO_MODEL, {
      input: {
        image_url,
        prompt
      }
    });

    res.json({
      success: true,
      request_id: job.request_id,
      model: VIDEO_MODEL,
      status: "IN_QUEUE"
    });

  } catch (error) {
    console.error("Video submission error:", error.message);

    res.status(500).json({
      success: false,
      error: "Video submission failed"
    });
  }
});

// Check video job status
app.get("/api/video/status/:id", async (req, res) => {
  try {
    const status = await fal.queue.status(
      VIDEO_MODEL,
      {
        requestId: req.params.id,
        logs: false
      }
    );

    res.json(status);

  } catch (error) {
    console.error("Status error:", error.message);

    res.status(500).json({
      error: "Unable to check job status"
    });
  }
});

// Get completed video
app.get("/api/video/result/:id", async (req, res) => {
  try {
    const result = await fal.queue.result(
      VIDEO_MODEL,
      {
        requestId: req.params.id
      }
    );

    res.json({
      success: true,
      video: result.data.video || null,
      result: result.data
    });

  } catch (error) {
    console.error("Result error:", error.message);

    res.status(500).json({
      error: "Unable to retrieve video result"
    });
  }
});

// Start server
app.listen(PORT, "0.0.0.0", () => {
  console.log(
    `Facebook Reels AI Backend running on port ${PORT}`
  );
});
