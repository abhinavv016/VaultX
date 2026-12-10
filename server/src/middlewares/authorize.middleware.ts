import { SharePermission } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';
import { prisma } from '../config/database.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { assertValidUuid } from '../validators/common.validator.js';

export type AccessLevel = 'OWNER' | 'EDITOR' | 'VIEWER';
export type ResourceType = 'file' | 'folder';

const permissionSatisfies = (
  granted: SharePermission,
  required: Exclude<AccessLevel, 'OWNER'>,
): boolean => {
  if (required === 'VIEWER') {
    return granted === SharePermission.VIEWER || granted === SharePermission.EDITOR;
  }
  return granted === SharePermission.EDITOR;
};

const hasAncestorFolderShare = async (
  folderId: string,
  userId: string,
  required: Exclude<AccessLevel, 'OWNER'>,
): Promise<boolean> => {
  const shares = await prisma.$queryRaw<Array<{ permission: SharePermission }>>`
    WITH RECURSIVE ancestor_folders AS (
      SELECT id, parent_folder_id
      FROM folders
      WHERE id = ${folderId}::uuid
      UNION ALL
      SELECT f.id, f.parent_folder_id
      FROM folders f
      INNER JOIN ancestor_folders af ON f.id = af.parent_folder_id
    )
    SELECT fs.permission
    FROM folder_shares fs
    INNER JOIN ancestor_folders af ON fs.folder_id = af.id
    WHERE fs.shared_with_id = ${userId}::uuid
  `;

  return shares.some((share) => permissionSatisfies(share.permission, required));
};

/**
 * Reusable authorization middleware enforcing resource ownership or shared permissions.
 * Uses only the authenticated user (`req.authUser.id`) derived from Clerk auth context.
 */
export const requireResourceAccess = (
  resourceType: ResourceType,
  requiredAccess: AccessLevel = 'VIEWER',
  paramName = 'id',
) => {
  return asyncHandler(async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    const authUser = req.authUser;
    if (!authUser) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }

    const resourceId = assertValidUuid(req.params[paramName], paramName);

    if (resourceType === 'folder') {
      const folder = await prisma.folder.findUnique({
        where: { id: resourceId },
        select: { id: true, ownerId: true },
      });

      if (!folder) {
        throw new AppError('Folder not found', 404, 'FOLDER_NOT_FOUND');
      }

      if (folder.ownerId === authUser.id) {
        next();
        return;
      }

      if (requiredAccess === 'OWNER') {
        throw new AppError(
          'Forbidden: only the folder owner can perform this action',
          403,
          'FORBIDDEN',
        );
      }

      const sharedAccess = await hasAncestorFolderShare(folder.id, authUser.id, requiredAccess);
      if (!sharedAccess) {
        throw new AppError('Forbidden: insufficient folder permissions', 403, 'FORBIDDEN');
      }

      next();
      return;
    }

    const file = await prisma.file.findUnique({
      where: { id: resourceId },
      select: { id: true, ownerId: true, folderId: true },
    });

    if (!file) {
      throw new AppError('File not found', 404, 'FILE_NOT_FOUND');
    }

    if (file.ownerId === authUser.id) {
      next();
      return;
    }

    if (requiredAccess === 'OWNER') {
      throw new AppError(
        'Forbidden: only the file owner can perform this action',
        403,
        'FORBIDDEN',
      );
    }

    const directShare = await prisma.fileShare.findUnique({
      where: {
        fileId_sharedWithId: {
          fileId: file.id,
          sharedWithId: authUser.id,
        },
      },
      select: { permission: true },
    });

    if (directShare && permissionSatisfies(directShare.permission, requiredAccess)) {
      next();
      return;
    }

    if (file.folderId) {
      const inheritedShare = await hasAncestorFolderShare(
        file.folderId,
        authUser.id,
        requiredAccess,
      );
      if (inheritedShare) {
        next();
        return;
      }
    }

    throw new AppError('Forbidden: insufficient file permissions', 403, 'FORBIDDEN');
  });
};
