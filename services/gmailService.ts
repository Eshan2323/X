import type { SendEmailPayload } from '../types';

// Helper to safely base64 encode a UTF-8 string, avoiding deprecated 'unescape'.
const utf8toB64 = (str: string): string => {
    return btoa(
        encodeURIComponent(str).replace(/%([0-9A-F]{2})/g, (match, p1) => {
            return String.fromCharCode(parseInt(p1, 16));
        })
    );
};

// Helper to encode a string for UTF-8 compatibility in headers.
const encodeHeader = (str: string): string => `=?utf-8?B?${utf8toB64(str)}?=`;

// Helper to base64 encode the body content, making it safe for the MIME message.
const encodeBody = (str: string): string => utf8toB64(str.replace(/\r\n/g, '\n'));

/**
 * Creates a complete, RFC 2822-compliant MIME message string.
 * This function handles simple HTML emails, emails with standard attachments (multipart/mixed),
 * and emails with inline images (multipart/related).
 * @param payload The email data.
 * @returns A raw MIME message string.
 */
const createMimeMessage = (payload: SendEmailPayload): string => {
    const { to, subject, body, attachment, placement, fromName, fromEmail } = payload;
    
    const messageParts: string[] = [];

    // --- Main Headers ---
    if (fromName && fromName.trim()) {
        messageParts.push(`From: ${encodeHeader(fromName)} <${fromEmail}>`);
    } else {
        messageParts.push(`From: <${fromEmail}>`);
    }
    messageParts.push(`To: ${to}`);
    messageParts.push(`Subject: ${encodeHeader(subject)}`);
    messageParts.push(`MIME-Version: 1.0`);

    if (!attachment) {
        // --- Case 1: Simple HTML Email (No Attachment) ---
        messageParts.push(`Content-Type: text/html; charset="UTF-8"`);
        messageParts.push(`Content-Transfer-Encoding: base64`);
        messageParts.push(''); // Blank line separating headers from body
        messageParts.push(encodeBody(body));

    } else {
        // --- Case 2: Multipart Email (With Attachment) ---
        const boundaryMixed = `----=_Part_Mixed_${Math.random().toString(36).substring(2, 16)}`;
        const boundaryRelated = `----=_Part_Related_${Math.random().toString(36).substring(2, 16)}`;
        const attachmentId = `attachment_${Math.random().toString(36).substring(2, 9)}`;
        
        // Encode filename to handle non-ASCII characters, as per RFC 2047.
        const encodedFilename = encodeHeader(attachment.filename);

        if (placement === 'inline' && attachment.mimeType.startsWith('image')) {
            // --- Subcase 2a: Inline Image Attachment (multipart/related) ---
            messageParts.push(`Content-Type: multipart/related; boundary="${boundaryRelated}"`);
            messageParts.push(''); // Blank line after main headers

            // Part 1: HTML Body with CID reference
            messageParts.push(`--${boundaryRelated}`);
            messageParts.push(`Content-Type: text/html; charset="UTF-8"`);
            messageParts.push(`Content-Transfer-Encoding: base64`);
            messageParts.push('');
            const bodyWithCid = `${body}<br/><img src="cid:${attachmentId}">`;
            messageParts.push(encodeBody(bodyWithCid));
            
            // Part 2: The inline image data
            messageParts.push(`--${boundaryRelated}`);
            messageParts.push(`Content-Type: ${attachment.mimeType}`);
            messageParts.push(`Content-Transfer-Encoding: base64`);
            messageParts.push(`Content-ID: <${attachmentId}>`);
            messageParts.push(`Content-Disposition: inline; filename=${encodedFilename}`);
            messageParts.push('');
            messageParts.push(attachment.base64);

            // Closing boundary for the related part
            messageParts.push(`--${boundaryRelated}--`);

        } else {
            // --- Subcase 2b: Standard File Attachment (multipart/mixed) ---
            messageParts.push(`Content-Type: multipart/mixed; boundary="${boundaryMixed}"`);
            messageParts.push(''); // Blank line after main headers

            // Part 1: The HTML Body
            messageParts.push(`--${boundaryMixed}`);
            messageParts.push(`Content-Type: text/html; charset="UTF-8"`);
            messageParts.push(`Content-Transfer-Encoding: base64`);
            messageParts.push('');
            messageParts.push(encodeBody(body));

            // Part 2: The file attachment data
            messageParts.push(`--${boundaryMixed}`);
            messageParts.push(`Content-Type: ${attachment.mimeType}`);
            messageParts.push(`Content-Transfer-Encoding: base64`);
            messageParts.push(`Content-Disposition: attachment; filename=${encodedFilename}`);
            messageParts.push('');
            messageParts.push(attachment.base64);

            // Closing boundary for the mixed part
            messageParts.push(`--${boundaryMixed}--`);
        }
    }
    
    return messageParts.join('\r\n');
};

/**
 * Sends an email using the Gmail API.
 * @param payload The email data.
 * @param gapi The authenticated Google API client instance.
 */
export const sendEmail = async (payload: SendEmailPayload, gapi: any): Promise<void> => {
    const rawMessage = createMimeMessage(payload);
    
    // The entire raw MIME message string must be base64url encoded for the Gmail API.
    // The rawMessage is now ASCII-safe, but we use the robust encoder as a safeguard.
    const encodedMessage = utf8toB64(rawMessage).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

    await gapi.client.gmail.users.messages.send({
        userId: 'me',
        resource: {
            raw: encodedMessage
        }
    });
};