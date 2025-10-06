import type { AttachmentData, AttachmentOptions } from '../types';

/**
 * Awaits for all images within an HTML element to load.
 * @param element The container element.
 * @returns A promise that resolves when all images are loaded.
 */
const waitForImages = (element: HTMLElement): Promise<void[]> => {
    const images = Array.from(element.querySelectorAll('img'));
    const promises = images.map(img => {
        if (img.complete) return Promise.resolve();
        return new Promise<void>((resolve) => {
            img.onload = () => resolve();
            // Resolve even on error to not block the whole process.
            // The canvas will just render a broken image icon in this case.
            img.onerror = () => resolve(); 
        });
    });
    return Promise.all(promises);
};


/**
 * Injects external stylesheets into an element to ensure styles are applied for rendering.
 * It specifically looks for the TailwindCSS CDN link used in this project.
 */
const injectStylesheets = async (element: HTMLElement, doc: Document) => {
    const tailwindSheet = Array.from(doc.styleSheets).find(
        (sheet) => sheet.href?.includes('cdn.tailwindcss.com')
    );

    if (tailwindSheet?.href) {
        try {
            // Browser caching should make this fetch fast after the first time.
            const cssText = await fetch(tailwindSheet.href).then(res => res.text());
            const styleElement = doc.createElement('style');
            styleElement.textContent = cssText;
            element.prepend(styleElement);
        } catch (error) {
            console.warn("Could not fetch and inject TailwindCSS stylesheet.", error);
        }
    }
};

/**
 * Prepends a CORS proxy to any absolute image URLs to prevent canvas tainting.
 * @param element The container element.
 */
const proxyExternalImages = (element: HTMLElement) => {
    const images = Array.from(element.querySelectorAll('img'));
    const corsProxy = 'https://corsproxy.io/?';
    
    for (const img of images) {
        // Only proxy absolute URLs. Leave relative/data URLs untouched.
        if (img.src && (img.src.startsWith('http://') || img.src.startsWith('https://'))) {
             try {
                // Check if it's not already a proxy URL to avoid double-proxying
                if (!img.src.includes('corsproxy.io')) {
                   img.src = `${corsProxy}${encodeURIComponent(img.src)}`;
                }
            } catch (e) {
                console.error("Could not encode image URL for proxy:", img.src, e);
            }
        }
    }
};


/**
 * Generates an attachment from an HTML string.
 * It uses a fast, image-based method for PDFs and a high-quality method for images.
 * @param htmlContent The HTML string to convert.
 * @param options Configuration for the attachment (format, filename, etc.).
 * @returns A promise that resolves to the attachment data.
 */
export const createAttachmentFromHtml = async (htmlContent: string, options: AttachmentOptions): Promise<AttachmentData> => {
    const { format, filename, renderWidth, renderScale } = options;

    // Create an off-screen container to reliably render the HTML for conversion.
    const container = document.createElement('div');
    container.style.position = 'absolute';
    container.style.left = '-9999px';
    container.style.top = '0';
    container.style.width = `${renderWidth}px`;
    container.style.fontFamily = 'sans-serif'; // Provide a default font context
    container.innerHTML = htmlContent;
    document.body.appendChild(container);

    try {
        // 1. Prepare container for rendering
        await injectStylesheets(container, document);
        
        // ** NEW STEP **: Proxy external images to avoid CORS issues.
        proxyExternalImages(container);
        
        await waitForImages(container);

        // 2. Process based on format
        if (format === 'pdf') {
            // New method for PDF generation: html2canvas -> jsPDF.
            // This provides a different performance profile than jsPDF.html() and is significantly faster
            // by avoiding complex DOM parsing and using an optimized render scale.
            const canvas = await window.html2canvas(container, {
                // For PDF generation, we use a scale of 1 for maximum speed.
                // A higher scale creates a much larger canvas, slowing down the process significantly.
                scale: 1, 
                useCORS: true,
                backgroundColor: '#ffffff',
                logging: false,
                width: renderWidth,
                windowWidth: renderWidth,
            });

            // Use JPEG for smaller file size in PDF, which also improves performance.
            const imgData = canvas.toDataURL('image/jpeg', 0.90);
            const imgWidth = canvas.width;
            const imgHeight = canvas.height;

            const { jsPDF } = window.jspdf;
            // Initialize PDF in A4 size, portrait orientation.
            const doc = new jsPDF({
                orientation: 'portrait',
                unit: 'px',
                format: 'a4',
            });
            
            const pdfWidth = doc.internal.pageSize.getWidth();
            const pdfHeight = doc.internal.pageSize.getHeight();
            
            // Calculate the height of the image in the PDF to maintain aspect ratio.
            const ratio = imgHeight / imgWidth;
            const pdfImgHeight = pdfWidth * ratio;

            let heightLeft = pdfImgHeight;
            let position = 0;

            // Add the first page.
            doc.addImage(imgData, 'JPEG', 0, position, pdfWidth, pdfImgHeight);
            heightLeft -= pdfHeight;

            // Add new pages if the image is taller than the page.
            while (heightLeft > 0) {
                position -= pdfHeight; // Move the image "up" on the next page.
                doc.addPage();
                doc.addImage(imgData, 'JPEG', 0, position, pdfWidth, pdfImgHeight);
                heightLeft -= pdfHeight;
            }

            const base64 = doc.output('datauristring').split(',')[1];
            
            return {
                base64,
                mimeType: 'application/pdf',
                filename: `${filename}.pdf`,
            };

        } else { // Handle all other image formats
            const canvas = await window.html2canvas(container, {
                scale: renderScale,
                useCORS: true,
                backgroundColor: '#ffffff',
                logging: false,
                allowTaint: true,
            });
            
            let mimeType: string;
            let fileExtension = format;

            switch (format) {
                case 'jpg':
                case 'jpeg':
                    mimeType = 'image/jpeg';
                    fileExtension = 'jpeg';
                    break;
                case 'tif':
                case 'tiff':
                    mimeType = 'image/tiff';
                    fileExtension = 'tiff';
                    break;
                case 'psd':
                    mimeType = 'image/vnd.adobe.photoshop';
                    break;
                default:
                    mimeType = `image/${format}`;
                    break;
            }
            
            const finalFilename = `${filename}.${fileExtension}`;
            
            // Get base64 string from canvas, removing the data URI prefix.
            // Note: Browser support for mime types other than png/jpeg/webp is limited.
            // If an unsupported type is requested, the browser will default to PNG data.
            const base64 = canvas.toDataURL(mimeType).split(',')[1];
            
            return {
                base64,
                mimeType,
                filename: finalFilename,
            };
        }

    } catch (error) {
        console.error(`Error generating ${format} attachment:`, error);
        throw new Error(`Failed to create ${format} from HTML.`);
    } finally {
        // Ensure the temporary container is removed from the DOM.
        document.body.removeChild(container);
    }
};