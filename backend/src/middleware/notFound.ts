import { Request, Response, NextFunction } from 'express';

export const notFound = (_req: Request, res: Response, next: NextFunction) => {
  const error = new Error(`Not Found - ${_req.originalUrl}`);
  res.status(404);
  next(error);
};
