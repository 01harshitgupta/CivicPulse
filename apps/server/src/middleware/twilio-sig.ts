import type { Request, Response, NextFunction } from 'express';
import twilio from 'twilio';
import { env, isTwilioConfigured } from '../config/env.js';

/**
 * Genuine Twilio webhook signature verification middleware.
 * When Twilio credentials are configured and TWILIO_VALIDATE_SIGNATURE=true,
 * every incoming webhook MUST carry a valid X-Twilio-Signature header.
 */
export function verifyTwilioSignature(req: Request, res: Response, next: NextFunction): void {
  if (!isTwilioConfigured || !env.TWILIO_VALIDATE_SIGNATURE) {
    next();
    return;
  }

  const signature = req.headers['x-twilio-signature'];
  if (!signature || typeof signature !== 'string') {
    res.status(403).type('text/plain').send('Missing X-Twilio-Signature header');
    return;
  }

  const protocol = (req.headers['x-forwarded-proto'] as string) || req.protocol;
  const host = (req.headers['x-forwarded-host'] as string) || req.get('host') || '';
  const url = `${protocol}://${host}${req.originalUrl}`;
  const isValid = twilio.validateRequest(env.TWILIO_AUTH_TOKEN, signature, url, req.body ?? {});

  if (!isValid) {
    res.status(403).type('text/plain').send('Invalid Twilio signature');
    return;
  }

  next();
}
