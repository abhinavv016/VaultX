export interface CreateFolderRequestInput {
  name: string;
  parentFolderId: string | null;
}

export interface RenameFolderRequestInput {
  name: string;
}

export interface MoveFolderRequestInput {
  parentFolderId: string | null;
}

export interface ListFoldersQueryInput {
  parentFolderId?: string | null;
  search?: string;
}

export interface FolderBreadcrumb {
  id: string;
  name: string;
}

export interface SerializedFolder {
  id: string;
  name: string;
  ownerId: string;
  parentFolderId: string | null;
  subfolderCount: number;
  fileCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface FolderDetailsResponse {
  folder: SerializedFolder;
  breadcrumbs: FolderBreadcrumb[];
}
