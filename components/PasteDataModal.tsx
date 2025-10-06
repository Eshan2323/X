import React, { useState } from 'react';
import { Icon } from './Icon';

interface PasteDataModalProps {
    isOpen: boolean;
    onClose: () => void;
    onProcess: (text: string) => Promise<void>;
}

export const PasteDataModal: React.FC<PasteDataModalProps> = ({ isOpen, onClose, onProcess }) => {
    const [textData, setTextData] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleProcessClick = async () => {
        setError(null);
        setIsLoading(true);
        try {
            await onProcess(textData);
            // On success, App.tsx will close the modal.
            // Reset state for next time it opens.
            setTextData('');
        } catch (err) {
            if (err instanceof Error) {
                setError(err.message);
            } else {
                setError('An unknown error occurred.');
            }
        } finally {
            setIsLoading(false);
        }
    };
    
    const handleClose = () => {
        // Reset state when closing
        setTextData('');
        setError(null);
        setIsLoading(false);
        onClose();
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4" onClick={handleClose} role="dialog" aria-modal="true">
            <div 
                className="bg-gray-800 rounded-lg shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col"
                onClick={e => e.stopPropagation()}
            >
                <div className="flex justify-between items-center p-4 border-b border-gray-700">
                    <h2 className="text-xl font-bold text-teal-400 flex items-center gap-2">
                        <Icon name="clipboard-paste" />
                        Paste Recipient Data
                    </h2>
                    <button onClick={handleClose} className="text-gray-400 hover:text-white" aria-label="Close">
                        <Icon name="close" />
                    </button>
                </div>
                
                <div className="p-6 space-y-4 flex-grow flex flex-col min-h-0">
                    <label htmlFor="paste-data-area" className="block text-sm font-medium text-gray-300">
                        Paste your data below. This can be a simple list of emails or CSV/TSV data with an "email" header.
                    </label>
                    <textarea
                        id="paste-data-area"
                        value={textData}
                        onChange={(e) => setTextData(e.target.value)}
                        className="w-full bg-gray-900 rounded-md py-2 px-3 flex-grow border border-gray-600 font-mono text-sm text-gray-300 focus:outline-none focus:ring-2 focus:ring-teal-500 disabled:opacity-50 resize-none"
                        placeholder="email,firstname,lastname
test1@example.com,John,Doe
test2@example.com,Jane,Smith"
                        disabled={isLoading}
                    />
                    {error && (
                        <div className="bg-red-900/50 border border-red-700 text-red-300 px-3 py-2 rounded-md text-sm" role="alert">
                            {error}
                        </div>
                    )}
                </div>

                <div className="p-4 border-t border-gray-700 flex justify-end items-center gap-3">
                    <button 
                        onClick={handleClose} 
                        className="bg-gray-600 hover:bg-gray-500 text-white font-bold py-2 px-4 rounded-md transition"
                    >
                        Cancel
                    </button>
                    <button 
                        onClick={handleProcessClick} 
                        className="bg-teal-600 hover:bg-teal-700 text-white font-bold py-2 px-4 rounded-md transition disabled:opacity-50 disabled:cursor-wait flex items-center gap-2"
                        disabled={isLoading || !textData.trim()}
                    >
                        {isLoading ? (
                            <>
                                <svg className="animate-spin -ml-1 mr-2 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                </svg>
                                Processing...
                            </>
                        ) : (
                            'Process Data'
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
};