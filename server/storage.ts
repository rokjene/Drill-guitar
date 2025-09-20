import { type PracticeSession, type InsertPracticeSession, type Chord } from "@shared/schema";
import { randomUUID } from "crypto";

// CRUD metode za vadne seje
export interface IStorage {
  getPracticeSession(id: string): Promise<PracticeSession | undefined>;
  createPracticeSession(session: InsertPracticeSession): Promise<PracticeSession>;
  updatePracticeSession(id: string, update: Partial<PracticeSession>): Promise<PracticeSession | undefined>;
  getAllPracticeSessions(): Promise<PracticeSession[]>;
  addChordToSession(sessionId: string, chord: Chord): Promise<void>;
}

export class MemStorage implements IStorage {
  private sessions: Map<string, PracticeSession>;

  constructor() {
    this.sessions = new Map();
  }

  async getPracticeSession(id: string): Promise<PracticeSession | undefined> {
    return this.sessions.get(id);
  }

  async createPracticeSession(sessionData: InsertPracticeSession): Promise<PracticeSession> {
    const id = randomUUID();
    const session: PracticeSession = {
      id,
      startTime: new Date(),
      chordsPlayed: [],
      ...sessionData
    };
    this.sessions.set(id, session);
    return session;
  }

  async updatePracticeSession(id: string, update: Partial<PracticeSession>): Promise<PracticeSession | undefined> {
    const session = this.sessions.get(id);
    if (!session) return undefined;
    
    const updatedSession = { ...session, ...update };
    this.sessions.set(id, updatedSession);
    return updatedSession;
  }

  async getAllPracticeSessions(): Promise<PracticeSession[]> {
    return Array.from(this.sessions.values());
  }

  async addChordToSession(sessionId: string, chord: Chord): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (session) {
      session.chordsPlayed.push(chord);
      this.sessions.set(sessionId, session);
    }
  }
}

export const storage = new MemStorage();
