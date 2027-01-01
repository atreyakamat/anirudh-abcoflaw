import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { initializeApp, getApps, cert } from 'firebase-admin/app';
import * as fs from 'fs';
import * as path from 'path';

const GOOGLE_KEYS = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

@Injectable()
export class FirebaseService implements OnModuleInit {
  private projectId?: string;
  private keys?: ReturnType<typeof import('jose').createRemoteJWKSet>;

  constructor(private configService: ConfigService) {}

  onModuleInit() {
    let projectId = this.configService.get<string>('FIREBASE_PROJECT_ID');
    let clientEmail = this.configService.get<string>('FIREBASE_CLIENT_EMAIL');
    let privateKey = this.configService.get<string>('FIREBASE_PRIVATE_KEY');
    
    // Check if firebase-credentials.json exists in backend root
    const credentialsPath = path.join(process.cwd(), 'firebase-credentials.json');
    if (fs.existsSync(credentialsPath)) {
      try {
        const fileContent = fs.readFileSync(credentialsPath, 'utf-8');
        const credentials = JSON.parse(fileContent);
        if (credentials.project_id && credentials.client_email && credentials.private_key) {
           projectId = credentials.project_id;
           clientEmail = credentials.client_email;
           privateKey = credentials.private_key;
        }
      } catch (err) {
        console.error('Failed to parse firebase-credentials.json', err);
      }
    }

    if (privateKey) {
      privateKey = privateKey.replace(/\\n/g, '\n');
    }

    if (!projectId || !clientEmail || !privateKey) {
      console.warn('Firebase Admin SDK config is missing. Google Auth will not work.');
      return;
    }

    this.projectId = projectId;
    if (getApps().length === 0) {
      initializeApp({
        credential: cert({
          projectId,
          clientEmail,
          privateKey,
        }),
      });
    }
  }

  /**
   * Checks a Google sign-in the way Firebase documents it for servers without its own auth package, which cannot be
   * loaded in a Netlify function. Accounts here are found by email, so only an email that Google has verified counts.
   */
  async verifyIdToken(token: string): Promise<{ email: string; name?: string }> {
    if (!this.projectId) throw new Error('Firebase Admin not initialized');
    const { createRemoteJWKSet, jwtVerify } = await import('jose');
    this.keys ??= createRemoteJWKSet(new URL(GOOGLE_KEYS));
    const { payload } = await jwtVerify(token, this.keys, {
      algorithms: ['RS256'],
      audience: this.projectId,
      issuer: `https://securetoken.google.com/${this.projectId}`,
    });
    if (!payload.sub || typeof payload.email !== 'string' || payload.email_verified !== true) throw new Error('The sign-in has no verified email');
    return { email: payload.email, name: typeof payload.name === 'string' ? payload.name : undefined };
  }
}
