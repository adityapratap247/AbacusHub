
declare global {
  namespace Express {
    interface Request { auth?: { userId: string; centreId: string; role: string } }
  }
}
export {};
