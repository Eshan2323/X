
import React, { useState, useCallback, useRef, useEffect } from 'react';
import { Composer } from './components/Composer';
import { RecipientManager } from './components/RecipientManager';
import { SenderControls } from './components/SenderControls';
import { TagReference } from './components/TagReference';
import { AuthManager } from './components/AuthManager';
import { Header } from './components/Header';
import { DataViewer } from './components/DataViewer';
import { SenderManagerModal } from './components/SenderManagerModal';
import type { Task, Recipient, EmailContent, AttachmentOptions, AuthState, BulkRecipient, NameRotationOptions, SendEmailPayload, Sender } from './types';
import { replaceTags, generateTagMap, generateRandomName } from './services/tagService';
import { createAttachmentFromHtml } from './services/attachmentService';
import { sendEmail } from './services/gmailService';

// A more robust parser for CSV/TXT files that handles quoted values and plain email lists.
const parseCSV = (text: string): { headers: string[], rows: { [key: string]: string }[] } => {
    // 1. Handle potential BOM at the start of the file
    if (text.charCodeAt(0) === 0xFEFF) {
        text = text.substring(1);
    }

    // 2. Normalize line endings and filter out empty lines
    const lines = text.trim().replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n').filter(line => line.trim() !== '');

    if (lines.length === 0) {
        return { headers: [], rows: [] };
    }

    const firstLine = lines[0].trim();
    const delimiterRegex = /[,;\t]/;
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    // 3. Check if it's a plain list of emails
    // Condition: No delimiters on the first line, and the first line looks like an email.
    if (!delimiterRegex.test(firstLine) && emailRegex.test(firstLine)) {
        const headers = ['email'];
        const rows = lines
            .map(line => line.trim())
            .filter(line => emailRegex.test(line)) // Only include valid-looking emails
            .map(email => ({ email: email }));
            
        return { headers, rows };
    }

    // 4. If not a plain list, parse as a delimited file (CSV/TSV etc.)
    let delimiter = ',';
    if (firstLine.includes(';')) {
        delimiter = ';';
    } else if (firstLine.includes('\t')) {
        delimiter = '\t';
    }

    // Helper to clean values: trim whitespace and remove surrounding quotes.
    const cleanValue = (val: string) => val.trim().replace(/^"|"$/g, '').trim();

    const headers = lines[0].split(delimiter).map(h => cleanValue(h).toLowerCase());
    
    const rows = lines.slice(1).map(line => {
        const values = line.split(delimiter).map(cleanValue);
        const rowObject: { [key: string]: string } = {};
        headers.forEach((header, index) => {
            rowObject[header] = values[index] || '';
        });
        return rowObject;
    });

    return { headers, rows };
};

/**
 * Prepares the complete payload for a single email by replacing tags and generating attachments.
 */
const prepareEmailPayload = async (
    recipient: Recipient, 
    content: EmailContent, 
    attachmentOpts: AttachmentOptions,
    senderName: string,
    fromEmail: string
): Promise<SendEmailPayload> => {
    const tagMap = generateTagMap(recipient, content);
    
    const finalSenderName = replaceTags(senderName, tagMap);
    const finalSubject = replaceTags(content.subject, tagMap);
    const finalBody = replaceTags(content.body, tagMap);
    
    let attachmentData = null;
    if (attachmentOpts.enabled) {
        const finalAttachmentHtml = replaceTags(content.attachmentHtml, tagMap);
        const finalFilename = replaceTags(attachmentOpts.filename, tagMap);
        // Pass the full options object to the attachment creator
        attachmentData = await createAttachmentFromHtml(finalAttachmentHtml, { ...attachmentOpts, filename: finalFilename });
    }
    
    return {
        to: recipient.email,
        subject: finalSubject,
        body: finalBody,
        attachment: attachmentData,
        placement: attachmentOpts.placement,
        fromName: finalSenderName,
        fromEmail: fromEmail,
    };
};

// FIX: Add `id` and `name` to the initial task object to conform to the updated Task interface.
const createInitialTask = (senderId: string | null): Task => ({
    id: crypto.randomUUID(),
    name: 'New Task',
    senderId,
    emailContent: { 
        name: '', 
        subject: '', 
        body: '', 
        attachmentHtml: '',
        tfn: '',
        atfn: '',
    },
    attachmentOptions: { 
        enabled: false, 
        format: 'pdf', 
        placement: 'attachment', 
        filename: '#RANDOM#',
        renderWidth: 750,
        renderScale: 2
    },
    nameRotationOptions: { enabled: false, interval: 10 },
    recipients: [],
    bulkData: [],
    bulkDataHeaders: [],
    checkerEmails: [],
    subjectList: [],
    sendDelay: 0,
    state: 'idle',
    sentCount: 0,
    totalCount: 0,
});


const App: React.FC = () => {
    const [task, setTask] = useState<Task | null>(null);
    const [senders, setSenders] = useState<Sender[]>([]);

    const [error, setError] = useState<string | null>(null);
    const [auth, setAuth] = useState<AuthState>({
      isSignedIn: false,
      gapi: null,
      tokenClient: null,
      user: null,
      authenticatedClientId: null,
    });
    const [isTagModalOpen, setIsTagModalOpen] = useState(false);
    const [isDataModalOpen, setIsDataModalOpen] = useState(false);
    const [isSenderModalOpen, setIsSenderModalOpen] = useState(false);

    const isSendingRef = useRef(false);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const checkerFileInputRef = useRef<HTMLInputElement>(null);
    const subjectFileInputRef = useRef<HTMLInputElement>(null);
    
    // Derived state
    const activeSender = senders.find(s => s.id === task?.senderId);
    const isCorrectSenderAuthenticated = auth.isSignedIn && !!activeSender && auth.authenticatedClientId === activeSender.clientId;

    // Effect for loading persisted data
    useEffect(() => {
        try {
            const savedSenders = localStorage.getItem('senders');
            if (savedSenders) setSenders(JSON.parse(savedSenders));
            
            const savedTask = localStorage.getItem('task');
            if (savedTask) {
                // FIX: Handle legacy tasks from localStorage that might be missing id/name.
                const parsedTask: any = JSON.parse(savedTask);
                if (!parsedTask.id) {
                    parsedTask.id = crypto.randomUUID();
                }
                if (!parsedTask.name) {
                    parsedTask.name = "Untitled Task";
                }
                setTask(parsedTask as Task);
            } else {
                 const defaultSenderId = savedSenders ? JSON.parse(savedSenders)[0]?.id : null;
                 const initialTask = createInitialTask(defaultSenderId);
                 setTask(initialTask);
            }
        } catch (e) {
            console.error("Failed to load data from localStorage", e);
            const initialTask = createInitialTask(null);
            setTask(initialTask);
        }
    }, []);

    // Effect for saving data
    useEffect(() => {
        if (task) {
            localStorage.setItem('task', JSON.stringify(task));
        }
        localStorage.setItem('senders', JSON.stringify(senders));
    }, [task, senders]);

    const updateTask = (updates: Partial<Task>) => {
        setTask(prevTask => (prevTask ? { ...prevTask, ...updates } : null));
    };

    const handleUploadClick = () => {
        fileInputRef.current?.click();
    };

    const handleCheckerUploadClick = () => {
        checkerFileInputRef.current?.click();
    };
    
    const handleSubjectUploadClick = () => {
        subjectFileInputRef.current?.click();
    };

    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        if (!task) return;
        const file = event.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (e) => {
            const text = e.target?.result as string;
            const { headers, rows } = parseCSV(text);
            
            if (rows.length === 0 || !headers.includes('email')) {
                alert("Upload failed: The file must be a plain list of emails, or a CSV/TXT file with an 'email' column header.");
                return;
            }

            const newBulkData: BulkRecipient[] = rows.map(row => ({
                id: `${row.email}-${Date.now()}-${Math.random()}`,
                data: row,
                sent: false
            }));

            updateTask({ bulkData: newBulkData, bulkDataHeaders: headers, recipients: [] }); // Reset queue
        };
        reader.readAsText(file);
        if (event.target) {
            event.target.value = '';
        }
    };
    
    const handleSubjectFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        if (!task) return;
        const file = event.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (e) => {
            const text = e.target?.result as string;
            const subjects = text.trim().replace(/\r\n/g, '\n').split('\n').map(line => line.trim()).filter(line => line);
            
            if (subjects.length === 0) {
                alert("Upload failed: The file contains no valid subjects.");
                return;
            }
            
            updateTask({ subjectList: subjects });
            alert(`${subjects.length} subjects loaded successfully.`);
        };
        reader.readAsText(file);
        if (event.target) {
            event.target.value = ''; // Reset file input
        }
    };

    const handleCheckerFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        if (!task) return;
        const file = event.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (e) => {
            const text = e.target?.result as string;
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            const emails = text.trim().replace(/\r\n/g, '\n').split('\n').map(line => line.trim()).filter(line => line && emailRegex.test(line));
            
            if (emails.length === 0) {
                alert("Upload failed: The file contains no valid email addresses.");
                return;
            }
            
            updateTask({ checkerEmails: emails });
            alert(`${emails.length} checker emails loaded successfully.`);
        };
        reader.readAsText(file);
        if (event.target) {
            event.target.value = ''; // Reset file input
        }
    };

    const handleLoadRecipients = (count: number) => {
        if (!task) return;
        const unsent = task.bulkData.filter(item => !item.sent);
        const toLoad = unsent.slice(0, count);

        const newRecipients: Recipient[] = toLoad.map(item => {
             if (!item.data.email) {
                console.warn("Skipping record without email:", item.data);
                return null;
             }
             return {
                id: item.id,
                email: item.data.email,
                data: item.data
             };
        }).filter((r): r is Recipient => r !== null);
        
        updateTask({ recipients: newRecipients });
    };

    const handleLoadCheckerEmails = useCallback(() => {
        if (!task) return;
        const bulkDataByEmail = new Map(task.bulkData.map(b => [b.data.email, b]));

        const checkerRecipients: Recipient[] = task.checkerEmails.map(email => {
            if (bulkDataByEmail.has(email)) {
                const bulkItem = bulkDataByEmail.get(email)!;
                return {
                    id: bulkItem.id,
                    email: bulkItem.data.email,
                    data: bulkItem.data
                };
            }
            return {
                id: `${email}-${Date.now()}`,
                email: email,
                data: { email }
            };
        });
        updateTask({ recipients: checkerRecipients });
    }, [task]);

    const handleRecipientsChange = useCallback((text: string) => {
        if (!task) return;
        const emailStrings = text.split('\n').map(line => line.trim()).filter(line => line);

        const existingRecipientsByEmail = new Map(task.recipients.map(r => [r.email, r]));
        const bulkDataByEmail = new Map(task.bulkData.map(b => [b.data.email, b]));

        const newRecipients: Recipient[] = emailStrings.map(email => {
            if (existingRecipientsByEmail.has(email)) return existingRecipientsByEmail.get(email)!;
            if (bulkDataByEmail.has(email)) {
                const bulkItem = bulkDataByEmail.get(email)!;
                return { id: bulkItem.id, email: bulkItem.data.email, data: bulkItem.data };
            }
            return { id: `${email}-${Date.now()}`, email: email, data: { email } };
        });
        updateTask({ recipients: newRecipients });
    }, [task]);
    
    const handleClearData = () => {
        if (window.confirm("Are you sure you want to clear all data? This cannot be undone.")) {
            updateTask({ bulkData: [], bulkDataHeaders: [], recipients: [] });
            setIsDataModalOpen(false);
        }
    };

    const handleStop = useCallback(() => {
        isSendingRef.current = false;
        updateTask({ state: 'idle' });
    }, []);

    const handleSend = useCallback(async () => {
        if (!task || !auth.isSignedIn || !auth.user?.email) {
            setError("Authentication failed. Please sign in.");
            return;
        }

        const validRecipients = task.recipients.filter(r => r.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email));

        if (validRecipients.length === 0) {
            setError("Recipient list is empty or contains no valid emails.");
            return;
        }
        if (!task.emailContent.subject.trim() || !task.emailContent.body.trim()) {
            setError("Subject and Body cannot be empty.");
            return;
        }

        isSendingRef.current = true;
        updateTask({ state: 'sending', sentCount: 0, totalCount: validRecipients.length });
        setError(null);
        
        const recipientsCopy = [...validRecipients];
        const alreadySentCount = task.bulkData.filter(item => item.sent).length;
        let currentSenderName = task.emailContent.name;

        for (const [index, recipient] of recipientsCopy.entries()) {
            if (!isSendingRef.current) {
                console.log("Sending stopped by user.");
                break;
            }

            try {
                const currentTotalSent = alreadySentCount + index;
                if (task.nameRotationOptions.enabled && task.nameRotationOptions.interval > 0 && currentTotalSent > 0 && currentTotalSent % task.nameRotationOptions.interval === 0) {
                    currentSenderName = generateRandomName('FNAME');
                }
                const senderNameForThisEmail = task.nameRotationOptions.enabled ? currentSenderName : task.emailContent.name;
                
                const payload = await prepareEmailPayload(
                    recipient,
                    task.emailContent,
                    task.attachmentOptions,
                    senderNameForThisEmail,
                    auth.user.email
                );

                await sendEmail(payload, auth.gapi);

                setTask(currentTask => {
                    if (!currentTask) return null;

                    const newBulkData = [...currentTask.bulkData];
                    const itemIndex = newBulkData.findIndex(item => item.id === recipient.id);
                    if (itemIndex > -1) {
                        newBulkData[itemIndex] = { ...newBulkData[itemIndex], sent: true };
                    }
                    return {
                        ...currentTask,
                        sentCount: currentTask.sentCount + 1,
                        recipients: currentTask.recipients.filter(r => r.id !== recipient.id),
                        bulkData: newBulkData,
                    };
                });


                if (task.sendDelay > 0) {
                    await new Promise(resolve => setTimeout(resolve, task.sendDelay));
                }

            } catch (err: unknown) {
                console.error(`Failed to send email to ${recipient.email}:`, err);
                
                let errorMessage = 'An unknown error occurred. See console for details.';
                if (err && typeof err === 'object') {
                    // GAPI error structure is { result: { error: { message: '...' } } }
                    const gapiError = (err as any)?.result?.error?.message;
                    if (typeof gapiError === 'string') {
                        errorMessage = gapiError;
                    } else if ('message' in err && typeof err.message === 'string') {
                        errorMessage = err.message;
                    }
                }

                setError(`Failed to send to ${recipient.email}. Reason: ${errorMessage}. Stopping process.`);
                handleStop();
                break;
            }
        }
        
        setTask(currentTask => {
            if (!currentTask) return null;

            const isCompleted = currentTask.bulkData.length > 0 && currentTask.bulkData.every(i => i.sent);
            const finalState = isCompleted ? 'completed' : 'idle';
            isSendingRef.current = false;

            return { ...currentTask, state: finalState };
        });

    }, [task, auth, handleStop]);
    
    const handleSaveSender = (sender: Omit<Sender, 'id'> & { id?: string }) => {
        setSenders(prev => {
            if (sender.id) { // Update existing
                return prev.map(s => s.id === sender.id ? { ...s, ...sender } : s);
            } else { // Add new
                return [...prev, { ...sender, id: crypto.randomUUID() }];
            }
        });
    };

    const handleDeleteSender = (senderId: string) => {
        setSenders(prev => prev.filter(s => s.id !== senderId));
        // Also, nullify this senderId if it was in use.
        updateTask({ senderId: task?.senderId === senderId ? null : task?.senderId });
    };

    return (
        <div className="w-screen h-screen text-gray-200 font-sans flex flex-col overflow-hidden">
            <Header
                onShowTags={() => setIsTagModalOpen(true)}
                onUploadClick={handleUploadClick}
                onCheckerUploadClick={handleCheckerUploadClick}
                onSubjectUploadClick={handleSubjectUploadClick}
                onShowData={() => setIsDataModalOpen(true)}
                onManageSenders={() => setIsSenderModalOpen(true)}
            />
            <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                accept=".csv,.txt"
                className="hidden"
                aria-hidden="true"
            />
             <input
                type="file"
                ref={checkerFileInputRef}
                onChange={handleCheckerFileChange}
                accept=".txt"
                className="hidden"
                aria-hidden="true"
            />
            <input
                type="file"
                ref={subjectFileInputRef}
                onChange={handleSubjectFileChange}
                accept=".txt"
                className="hidden"
                aria-hidden="true"
            />
            <main className="flex-grow flex flex-col overflow-hidden p-3">
                <AuthManager
                    auth={auth}
                    setAuth={setAuth}
                    activeSender={activeSender || null}
                    senders={senders}
                />
                
                {error && (
                    <div className="bg-red-800 border border-red-600 text-white px-4 py-3 rounded-md relative mb-4" role="alert">
                        <strong className="font-bold">Error: </strong>
                        <span className="block sm:inline">{error}</span>
                        <span className="absolute top-0 bottom-0 right-0 px-4 py-3" onClick={() => setError(null)}>
                            <svg className="fill-current h-6 w-6 text-white" role="button" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><title>Close</title><path d="M14.348 14.849a1.2 1.2 0 0 1-1.697 0L10 11.819l-2.651 3.029a1.2 1.2 0 1 1-1.697-1.697l2.758-3.15-2.759-3.152a1.2 1.2 0 1 1 1.697-1.697L10 8.183l2.651-3.031a1.2 1.2 0 1 1 1.697 1.697l-2.758 3.152 2.758 3.15a1.2 1.2 0 0 1 0 1.698z"/></svg>
                        </span>
                    </div>
                )}
                
                {task ? (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 flex-grow min-h-0">
                        <div className="lg:col-span-8 flex flex-col space-y-3">
                            <Composer
                                task={task}
                                onTaskChange={updateTask}
                                disabled={task.state === 'sending'}
                                senders={senders}
                            />
                            <SenderControls
                                task={task}
                                onTaskChange={updateTask}
                                onSend={handleSend}
                                onStop={handleStop}
                                isSignedIn={auth.isSignedIn}
                                isCorrectSender={isCorrectSenderAuthenticated}
                            />
                        </div>
                        <div className="lg:col-span-4">
                            <RecipientManager
                                task={task}
                                onTaskChange={updateTask}
                                disabled={task.state === 'sending'}
                                loadRecipients={handleLoadRecipients}
                                onLoadChecker={handleLoadCheckerEmails}
                            />
                        </div>
                    </div>
                ) : (
                    <div className="flex-grow flex items-center justify-center text-gray-500">
                        <p>Loading application state...</p>
                    </div>
                )}
            </main>
            <TagReference 
                isOpen={isTagModalOpen} 
                onClose={() => setIsTagModalOpen(false)}
                customTags={task?.bulkDataHeaders || []}
            />
            <DataViewer
                isOpen={isDataModalOpen}
                onClose={() => setIsDataModalOpen(false)}
                task={task || undefined}
                onClearData={handleClearData}
                disabled={task?.state === 'sending'}
            />
            <SenderManagerModal
                isOpen={isSenderModalOpen}
                onClose={() => setIsSenderModalOpen(false)}
                senders={senders}
                onSave={handleSaveSender}
                onDelete={handleDeleteSender}
            />
        </div>
    );
};

export default App;
