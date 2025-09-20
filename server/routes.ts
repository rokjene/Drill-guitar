import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { practiceSessionSchema, chordSchema } from "@shared/schema";

export async function registerRoutes(app: Express): Promise<Server> {
  // API routes za vadne seje kitarskih akordov
  
  // Ustvari novo vadno sejo
  app.post("/api/practice-sessions", async (req, res) => {
    try {
      const sessionData = practiceSessionSchema.parse(req.body);
      const session = await storage.createPracticeSession(sessionData);
      res.json(session);
    } catch (error) {
      res.status(400).json({ error: "Invalid session data" });
    }
  });

  // Pridobi vse vadne seje
  app.get("/api/practice-sessions", async (req, res) => {
    try {
      const sessions = await storage.getAllPracticeSessions();
      res.json(sessions);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch sessions" });
    }
  });

  // Pridobi specifično vadno sejo
  app.get("/api/practice-sessions/:id", async (req, res) => {
    try {
      const session = await storage.getPracticeSession(req.params.id);
      if (!session) {
        return res.status(404).json({ error: "Session not found" });
      }
      res.json(session);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch session" });
    }
  });

  // Posodobi vadno sejo (npr. končaj sejo)
  app.patch("/api/practice-sessions/:id", async (req, res) => {
    try {
      const updates = req.body;
      const session = await storage.updatePracticeSession(req.params.id, updates);
      if (!session) {
        return res.status(404).json({ error: "Session not found" });
      }
      res.json(session);
    } catch (error) {
      res.status(500).json({ error: "Failed to update session" });
    }
  });

  // Dodaj akord v vadno sejo
  app.post("/api/practice-sessions/:id/chords", async (req, res) => {
    try {
      const chord = chordSchema.parse(req.body);
      await storage.addChordToSession(req.params.id, chord);
      res.json({ success: true });
    } catch (error) {
      res.status(400).json({ error: "Invalid chord data" });
    }
  });

  const httpServer = createServer(app);

  return httpServer;
}
