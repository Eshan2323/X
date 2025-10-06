import React from 'react';
import type { Task, Sender, AttachmentFormat } from '../types';
import { generateRandomName } from '../services/tagService';
import { Icon } from './Icon';

interface ComposerProps {
    task: Task;
    onTaskChange: (updates: Partial<Task>) => void;
    disabled: boolean;
    senders: Sender[];
}

export const Composer: React.FC<ComposerProps> = ({ task, onTaskChange, disabled, senders }) => {
    const { emailContent, attachmentOptions, nameRotationOptions } = task;

    const handleContentChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        onTaskChange({ emailContent: { ...emailContent, [name]: value } });
    };

    const handleAttachmentOptionChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        let newOptions = { ...attachmentOptions, [name]: value as AttachmentFormat | 'inline' | 'attachment' };

        // Logic: if format is changed to pdf, placement must be 'attachment'.
        if (name === 'format' && value === 'pdf') {
            newOptions.placement = 'attachment';
        }
        
        onTaskChange({ attachmentOptions: newOptions as any });
    };
    
    const handleRotationChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const { name, value, type } = e.target;
        const target = e.target as HTMLInputElement;
        let newOptions = { ...nameRotationOptions };

        if (type === 'checkbox') {
            newOptions.enabled = target.checked;
        } else if (type === 'number') {
            newOptions.interval = Math.max(1, parseInt(value, 10) || 1);
        }
        onTaskChange({ nameRotationOptions: newOptions });
    };
    
    const handleSenderChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        onTaskChange({ senderId: e.target.value || null });
    };

    const handleGenerateName = () => {
        onTaskChange({ emailContent: { ...emailContent, name: generateRandomName('FNAME') } });
    };

    const handleGetRandomSubject = () => {
        if (task.subjectList && task.subjectList.length > 0) {
            const randomSubject = task.subjectList[Math.floor(Math.random() * task.subjectList.length)];
            onTaskChange({ emailContent: { ...emailContent, subject: randomSubject } });
        }
    };

    const inputClasses = "w-full bg-gray-900 border border-gray-600 rounded-md py-1.5 px-3 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500 transition duration-150 ease-in-out disabled:opacity-50";
    const textareaClasses = "bg-gray-900 border border-gray-600 rounded-md py-2 px-3 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500 transition duration-150 ease-in-out disabled:opacity-50 font-mono text-sm resize-none";
    const labelClasses = "block text-sm font-medium text-gray-300 mb-1";
    const attachmentDisabled = disabled || !attachmentOptions.enabled;

    return (
        <div className="bg-gray-800/50 rounded-lg p-3 shadow-lg space-y-3 flex flex-col flex-grow">
            <h2 className="text-xl font-bold text-teal-400 flex items-center gap-2 flex-shrink-0"><Icon name="compose" />Email Composer</h2>
            
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 flex-shrink-0">
                 <div>
                    <label htmlFor="senderId" className={labelClasses}>Sender Account</label>
                    <select
                        id="senderId"
                        name="senderId"
                        value={task.senderId || ''}
                        onChange={handleSenderChange}
                        className={inputClasses}
                        disabled={disabled}
                    >
                        <option value="">-- Select a Sender --</option>
                        {senders.map(sender => (
                            <option key={sender.id} value={sender.id}>
                                {sender.name}
                            </option>
                        ))}
                    </select>
                </div>
                 <div>
                    <label htmlFor="subject" className={labelClasses}>Subject</label>
                    <div className="flex items-center gap-2">
                        <input
                            type="text"
                            id="subject"
                            name="subject"
                            value={emailContent.subject}
                            onChange={handleContentChange}
                            className={`${inputClasses} flex-grow`}
                            disabled={disabled}
                        />
                        <button
                            onClick={handleGetRandomSubject}
                            disabled={disabled || !task.subjectList || task.subjectList.length === 0}
                            title={(!task.subjectList || task.subjectList.length === 0) ? "Upload a subject list first" : "Get a random subject"}
                            className="bg-sky-600 hover:bg-sky-700 text-white font-bold py-1.5 px-3 rounded-md flex-shrink-0 transition disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            Get Subject
                        </button>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 flex-shrink-0">
                <div>
                    <label htmlFor="tfn" className={labelClasses}>TFN Number</label>
                    <input
                        type="text"
                        id="tfn"
                        name="tfn"
                        value={emailContent.tfn || ''}
                        onChange={handleContentChange}
                        className={inputClasses}
                        disabled={disabled}
                    />
                </div>
                <div>
                    <label htmlFor="atfn" className={labelClasses}>Alternative TFN</label>
                    <input
                        type="text"
                        id="atfn"
                        name="atfn"
                        value={emailContent.atfn || ''}
                        onChange={handleContentChange}
                        className={inputClasses}
                        disabled={disabled}
                    />
                </div>
            </div>

            <div className="flex items-center justify-between flex-shrink-0">
                 <div>
                    <label htmlFor="name" className={labelClasses}>Sender Name</label>
                    <div className="flex items-center gap-2">
                        <input
                            type="text"
                            id="name"
                            name="name"
                            value={emailContent.name}
                            onChange={handleContentChange}
                            className={inputClasses}
                            disabled={disabled || nameRotationOptions.enabled}
                        />
                         <button onClick={handleGenerateName} className="bg-teal-600 hover:bg-teal-700 text-white font-bold py-1.5 px-3 rounded-md flex-shrink-0 transition disabled:opacity-50" disabled={disabled}>Generate</button>
                    </div>
                </div>
            </div>

            <div className="flex items-center justify-between bg-gray-900/40 rounded-md p-2 flex-shrink-0">
                {/* Rotation controls */}
                <div className="flex items-center gap-4">
                    <div className="flex items-center">
                        <input
                            id="enableNameRotation"
                            name="enabled"
                            type="checkbox"
                            checked={nameRotationOptions.enabled}
                            onChange={handleRotationChange}
                            className="h-4 w-4 rounded border-gray-500 bg-gray-700 text-teal-600 focus:ring-teal-500 disabled:opacity-50"
                            disabled={disabled}
                        />
                        <label htmlFor="enableNameRotation" className="ml-2 block text-sm font-medium text-gray-300">
                            Rotate Sender Name
                        </label>
                    </div>
                    <div className="flex items-center gap-2">
                        <label htmlFor="interval" className="text-sm text-gray-400">every</label>
                        <input
                            type="number"
                            id="interval"
                            name="interval"
                            value={nameRotationOptions.interval}
                            onChange={handleRotationChange}
                            className={`${inputClasses} w-20 text-center !py-1`}
                            disabled={disabled || !nameRotationOptions.enabled}
                            min="1"
                        />
                         <span className="text-sm text-gray-400">sent emails.</span>
                    </div>
                </div>
                 {/* Attachment enable */}
                <div className="flex items-center">
                    <input
                        id="enableAttachment"
                        name="enabled"
                        type="checkbox"
                        checked={attachmentOptions.enabled}
                        onChange={(e) => onTaskChange({ attachmentOptions: { ...attachmentOptions, enabled: e.target.checked } })}
                        className="h-4 w-4 rounded border-gray-500 bg-gray-700 text-teal-600 focus:ring-teal-500 disabled:opacity-50"
                        disabled={disabled}
                    />
                    <label htmlFor="enableAttachment" className="ml-2 block text-sm font-medium text-teal-400">
                        Add Attachment
                    </label>
                </div>
            </div>
            
            <div className="grid grid-cols-2 gap-4 flex-grow min-h-0">
                {/* Col 1: Body */}
                <div className="flex flex-col">
                    <label htmlFor="body" className={labelClasses}>Body (HTML Supported)</label>
                    <textarea
                        id="body"
                        name="body"
                        value={emailContent.body}
                        onChange={handleContentChange}
                        className={`${textareaClasses} flex-grow`}
                        disabled={disabled}
                    />
                </div>

                {/* Col 2: Attachments */}
                <div className="flex flex-col space-y-2 min-h-0">
                    <div className="flex flex-col flex-grow min-h-0">
                        <label htmlFor="attachmentHtml" className={labelClasses}>Attachment HTML (Tags Supported)</label>
                        <textarea
                            id="attachmentHtml"
                            name="attachmentHtml"
                            value={emailContent.attachmentHtml}
                            onChange={handleContentChange}
                            className={`${textareaClasses} flex-grow`}
                            disabled={attachmentDisabled}
                        />
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2 flex-shrink-0">
                        <div>
                            <label htmlFor="filename" className={`${labelClasses} !text-xs`}>Filename</label>
                            <input
                                type="text"
                                id="filename"
                                name="filename"
                                value={attachmentOptions.filename}
                                onChange={handleAttachmentOptionChange}
                                className={`${inputClasses} !py-1`}
                                disabled={attachmentDisabled}
                            />
                        </div>
                        <div>
                            <label htmlFor="format" className={`${labelClasses} !text-xs`}>Format</label>
                             <select
                                id="format"
                                name="format"
                                value={attachmentOptions.format}
                                onChange={handleAttachmentOptionChange}
                                className={`${inputClasses} !py-1`}
                                disabled={attachmentDisabled}
                                title="Note: Browser support for formats other than PDF, PNG, JPEG, and WEBP may be limited."
                            >
                                <option value="pdf">PDF</option>
                                <option value="jpeg">JPEG</option>
                                <option value="jpg">JPG</option>
                                <option value="png">PNG</option>
                                <option value="webp">WEBP</option>
                                <option value="bmp">BMP</option>
                                <option value="tiff">TIFF</option>
                                <option value="tif">TIF</option>
                                <option value="heic">HEIC</option>
                                <option value="heif">HEIF</option>
                                <option value="psd">PSD</option>
                            </select>
                        </div>
                        <div>
                            <label htmlFor="placement" className={`${labelClasses} !text-xs`}>Placement</label>
                            <select
                                id="placement"
                                name="placement"
                                value={attachmentOptions.placement}
                                onChange={handleAttachmentOptionChange}
                                className={`${inputClasses} !py-1`}
                                disabled={attachmentDisabled || attachmentOptions.format === 'pdf'}
                            >
                                <option value="attachment">As Attachment</option>
                                <option value="inline">Inline (in body)</option>
                            </select>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};