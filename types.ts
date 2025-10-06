// Declarations for Google API scripts loaded in index.html
declare global {
  interface Window {
    google: any;
    gapi: any;
    html2canvas: any;
    jspdf: any;
  }
}

export interface Sender {
    id: string;
    name: string;
    apiKey: string;
    clientId: string;
}

export interface Recipient {
    id: string;
    email: string;
    data: { [key: string]: string }; // Custom data from bulk upload
}

export interface BulkRecipient {
    id: string;
    data: { [key:string]: string };
    sent: boolean;
}

export interface EmailContent {
    name: string;
    subject: string;
    body: string;
    attachmentHtml: string;
    tfn: string;
    atfn: string;
}

export type AttachmentFormat =
  | 'pdf'
  | 'png'
  | 'jpeg'
  | 'jpg'
  | 'webp'
  | 'bmp'
  | 'tiff'
  | 'tif'
  | 'heic'
  | 'heif'
  | 'psd';

export interface AttachmentOptions {
    enabled: boolean;
    format: AttachmentFormat;
    placement: 'inline' | 'attachment';
    filename: string;
    renderWidth: number;
    renderScale: number;
}

export interface NameRotationOptions {
    enabled: boolean;
    interval: number;
}

export type TaskState = 'idle' | 'sending' | 'completed';

export interface Task {
  // FIX: Add id and name to the Task interface to support components like TaskBar.
  id: string;
  name: string;
  senderId: string | null;
  emailContent: EmailContent;
  attachmentOptions: AttachmentOptions;
  nameRotationOptions: NameRotationOptions;
  recipients: Recipient[];
  bulkData: BulkRecipient[];
  bulkDataHeaders: string[];
  checkerEmails: string[];
  subjectList: string[];
  sendDelay: number;
  state: TaskState;
  sentCount: number;
  totalCount: number;
}


export interface AttachmentData {
    base64: string;
    mimeType: string;
    filename: string;
}

export interface SendEmailPayload {
    to: string;
    subject: string;
    body: string;
    attachment: AttachmentData | null;
    placement: 'inline' | 'attachment';
    fromName: string;
    fromEmail: string;
}

export interface AuthState {
    isSignedIn: boolean;
    gapi: any | null;
    tokenClient: any | null;
    user: {
        name: string;
        email: string;
        picture: string;
    } | null;
    authenticatedClientId: string | null;
}
