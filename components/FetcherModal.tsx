import React, { useState } from 'react';
import { Icon } from './Icon';

interface FetcherModalProps {
    isOpen: boolean;
    onClose: () => void;
    onFetch: (url: string) => Promise<void>;
}

export const FetcherModal: React.FC<FetcherModalProps> = ({ isOpen, onClose, onFetch }) => {
    const [url, setUrl] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleFetchClick = async () => {
        setError(null);
        setIsLoading(true);
        try {
            await onFetch(url);
            // On success, App.tsx will close the modal.
            // Reset state for next time it opens.
            setUrl('');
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
        setUrl('');
        setError(null);
        setIsLoading(false);
        onClose();
    };

    if (!isOpen) return null;

    const inputClasses = "w-full bg-gray-900 border border-gray-600 rounded-md py-2 px-3 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500 transition duration-150 ease-in-out disabled:opacity-50";

    return (
        <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4" onClick={handleClose} role="dialog" aria-modal="true">
            <div 
                className="bg-gray-800 rounded-lg shadow-2xl w-full max-w-lg flex flex-col"
                onClick={e => e.stopPropagation()}
            >
                <div className="flex justify-between items-center p-4 border-b border-gray-700">
                    <h2 className="text-xl font-bold text-teal-400 flex items-center gap-2">
                        <Icon name="link" />
                        Fetch Data from URL
                    </h2>
                    <button onClick={handleClose} className="text-gray-400 hover:text-white" aria-label="Close">
                        <Icon name="close" />
                    </button>
                </div>
                
                <div className="p-6 space-y-4">
                    <div>
                        <label htmlFor="fetch-url" className="block text-sm font-medium text-gray-300 mb-1">
                            Data Source URL
                        </label>
                        <input
                            id="fetch-url"
                            type="url"
                            value={url}
                            onChange={(e) => setUrl(e.target.value)}
                            className={inputClasses}
                            placeholder="https://example.com/data.csv"
                            disabled={isLoading}
                        />
                        <p className="text-xs text-gray-500 mt-1">
                            Provide a public URL to a CSV, TXT, or plain email list file. The URL must support CORS.
                        </p>
                    </div>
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
                        onClick={handleFetchClick} 
                        className="bg-teal-600 hover:bg-teal-700 text-white font-bold py-2 px-4 rounded-md transition disabled:opacity-50 disabled:cursor-wait flex items-center gap-2"
                        disabled={isLoading || !url}
                    >
                        {isLoading ? (
                            <>
                                <svg className="animate-spin -ml-1 mr-2 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                </svg>
                                Fetching...
                            </>
                        ) : (
                            'Fetch Data'
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
};