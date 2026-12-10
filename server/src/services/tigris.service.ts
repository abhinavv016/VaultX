import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
  PutBucketCorsCommand,
  PutObjectCommand,
  type S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { Readable } from 'node:stream';
import { env } from '../config/env.js';
import { isTigrisConfigured, tigrisClient } from '../config/tigris.js';
import type { TigrisObjectMetadata } from '../types/file.types.js';
import { AppError } from '../utils/AppError.js';

const DEFAULT_UPLOAD_TTL_SECONDS = 300;
const DEFAULT_DOWNLOAD_TTL_SECONDS = 120;
const MAX_PRESIGNED_TTL_SECONDS = 900;

export type PresignUrlFn = typeof getSignedUrl;

export interface TigrisStorageServiceOptions {
  client?: S3Client;
  bucketName?: string;
  skipConfigCheck?: boolean;
  presignFn?: PresignUrlFn;
}

export interface UploadObjectInput {
  key: string;
  body: Buffer | Uint8Array | string | Readable;
  contentType: string;
  contentLength?: number;
  metadata?: Record<string, string>;
}

export interface RetrievedObject {
  key: string;
  body: Readable | ReadableStream | Blob | undefined;
  contentType: string;
  contentLength: number;
  eTag: string | null;
}

export interface PresignedUploadUrlInput {
  key: string;
  contentType: string;
  contentLength?: number;
  expiresInSeconds?: number;
}

export interface PresignedDownloadUrlInput {
  key: string;
  fileName: string;
  contentType?: string;
  expiresInSeconds?: number;
}

const isNotFoundS3Error = (error: unknown): boolean => {
  if (!error || typeof error !== 'object') return false;
  const err = error as { name?: string; $metadata?: { httpStatusCode?: number } };
  return (
    err.name === 'NotFound' || err.name === 'NoSuchKey' || err.$metadata?.httpStatusCode === 404
  );
};

const clampTtl = (requested: number | undefined, fallback: number): number => {
  const ttl = requested ?? fallback;
  if (!Number.isFinite(ttl) || ttl <= 0) {
    return fallback;
  }
  return Math.min(Math.floor(ttl), MAX_PRESIGNED_TTL_SECONDS);
};

export class TigrisStorageService {
  private readonly client: S3Client;
  private readonly bucketName: string;
  private readonly skipConfigCheck: boolean;
  private readonly presignFn: PresignUrlFn;

  constructor(options: TigrisStorageServiceOptions = {}) {
    this.client = options.client ?? tigrisClient;
    this.bucketName = options.bucketName ?? env.tigris.bucketName;
    this.skipConfigCheck = options.skipConfigCheck ?? false;
    this.presignFn = options.presignFn ?? getSignedUrl;
  }

  public getBucketName(): string {
    return this.bucketName;
  }

  private assertConfigured(): void {
    if (this.skipConfigCheck) {
      return;
    }
    if (!isTigrisConfigured()) {
      throw new AppError(
        'Tigris object storage is not configured. Set TIGRIS_ACCESS_KEY_ID, TIGRIS_SECRET_ACCESS_KEY, TIGRIS_BUCKET_NAME, and TIGRIS_ENDPOINT in server/.env.',
        503,
        'STORAGE_CONFIG_MISSING',
      );
    }
  }

  public async uploadObject(
    input: UploadObjectInput,
  ): Promise<{ key: string; eTag: string | null }> {
    this.assertConfigured();

    const command = new PutObjectCommand({
      Bucket: this.bucketName,
      Key: input.key,
      Body: input.body,
      ContentType: input.contentType,
      ...(input.contentLength !== undefined ? { ContentLength: input.contentLength } : {}),
      ...(input.metadata ? { Metadata: input.metadata } : {}),
    });

    const result = await this.client.send(command);
    return {
      key: input.key,
      eTag: result.ETag ?? null,
    };
  }

  public async getObject(key: string): Promise<RetrievedObject> {
    this.assertConfigured();

    try {
      const command = new GetObjectCommand({
        Bucket: this.bucketName,
        Key: key,
      });

      const result = await this.client.send(command);
      return {
        key,
        body: result.Body,
        contentType: result.ContentType ?? 'application/octet-stream',
        contentLength: result.ContentLength ?? 0,
        eTag: result.ETag ?? null,
      };
    } catch (error) {
      if (isNotFoundS3Error(error)) {
        throw new AppError('Object not found in Tigris storage', 404, 'OBJECT_NOT_FOUND');
      }
      throw error;
    }
  }

  public async deleteObject(key: string): Promise<void> {
    this.assertConfigured();

    const command = new DeleteObjectCommand({
      Bucket: this.bucketName,
      Key: key,
    });

    await this.client.send(command);
  }

  public async getObjectMetadata(key: string): Promise<TigrisObjectMetadata> {
    this.assertConfigured();

    try {
      const command = new HeadObjectCommand({
        Bucket: this.bucketName,
        Key: key,
      });

      const result = await this.client.send(command);
      return {
        key,
        contentLength: result.ContentLength ?? 0,
        contentType: result.ContentType ?? 'application/octet-stream',
        eTag: result.ETag ?? null,
        lastModified: result.LastModified ?? null,
        metadata: result.Metadata ?? {},
      };
    } catch (error) {
      if (isNotFoundS3Error(error)) {
        throw new AppError('Uploaded object not found in Tigris storage', 404, 'OBJECT_NOT_FOUND');
      }
      throw error;
    }
  }

  public async objectExists(key: string): Promise<boolean> {
    this.assertConfigured();

    try {
      await this.client.send(
        new HeadObjectCommand({
          Bucket: this.bucketName,
          Key: key,
        }),
      );
      return true;
    } catch (error) {
      if (isNotFoundS3Error(error)) {
        return false;
      }
      throw error;
    }
  }

  public async generatePresignedUploadUrl(
    input: PresignedUploadUrlInput,
  ): Promise<{ url: string; expiresInSeconds: number }> {
    this.assertConfigured();

    const expiresInSeconds = clampTtl(input.expiresInSeconds, DEFAULT_UPLOAD_TTL_SECONDS);
    const command = new PutObjectCommand({
      Bucket: this.bucketName,
      Key: input.key,
      ContentType: input.contentType,
      ...(input.contentLength !== undefined ? { ContentLength: input.contentLength } : {}),
    });

    const url = await this.presignFn(this.client, command, { expiresIn: expiresInSeconds });
    return { url, expiresInSeconds };
  }

  public async generatePresignedDownloadUrl(
    input: PresignedDownloadUrlInput,
  ): Promise<{ url: string; expiresInSeconds: number }> {
    this.assertConfigured();

    const expiresInSeconds = clampTtl(input.expiresInSeconds, DEFAULT_DOWNLOAD_TTL_SECONDS);
    const safeFileName = input.fileName.replace(/["\\\r\n]/g, '_');

    const command = new GetObjectCommand({
      Bucket: this.bucketName,
      Key: input.key,
      ResponseContentDisposition: `attachment; filename="${safeFileName}"`,
      ...(input.contentType ? { ResponseContentType: input.contentType } : {}),
    });

    const url = await this.presignFn(this.client, command, { expiresIn: expiresInSeconds });
    return { url, expiresInSeconds };
  }

  public async checkConnection(): Promise<{ bucket: string; endpoint: string }> {
    this.assertConfigured();

    await this.client.send(
      new HeadBucketCommand({
        Bucket: this.bucketName,
      }),
    );

    return {
      bucket: this.bucketName,
      endpoint: env.tigris.endpoint,
    };
  }

  public async configureCors(allowedOrigin: string = env.clientUrl): Promise<void> {
    this.assertConfigured();

    const command = new PutBucketCorsCommand({
      Bucket: this.bucketName,
      CORSConfiguration: {
        CORSRules: [
          {
            AllowedOrigins: [allowedOrigin],
            AllowedMethods: ['GET', 'PUT', 'HEAD'],
            AllowedHeaders: ['Content-Type', 'Content-Length'],
            ExposeHeaders: ['ETag'],
            MaxAgeSeconds: 3600,
          },
        ],
      },
    });

    await this.client.send(command);
  }
}

export const tigrisService = new TigrisStorageService();
