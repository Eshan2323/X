import React, { useState, useEffect } from 'react';
import { Icon } from './Icon';
import type { Sender } from '../types';

interface SenderManagerModalProps {
    isOpen: boolean;
    onClose: () => void;
    senders: Sender[];
    onSave: (sender: Omit<Sender, 'id'> & { id?: string }) => void;
    onDelete: (senderId: string) => void;
}

export const SenderManagerModal: React.FC<SenderManagerModalProps> = ({ isOpen, onClose, senders, onSave, onDelete }) => {
    const [name, setName] = useState('');
    const [apiKey, setApiKey] = useState('');
    const [clientId, setClientId] = useState('');
    const [editingId, setEditingId] = useState<string | null>(null);

    useEffect(() => {
        if (!isOpen) {
            // Reset form when modal is closed
            setName('');
            setApiKey('');
            setClientId('');
            setEditingId(null);
        }
    }, [isOpen]);

    const handleSave = () => {
        if (!name.trim() || !apiKey.trim() || !clientId.trim()) {
            alert('All fields are required.');
            return;
        }
        onSave({ id: editingId || undefined, name, apiKey, clientId });
        // Reset form for next entry
        setName('');
        setApiKey('');
        setClientId('');
        setEditingId(null);
    };
    
    const handleEdit = (sender: Sender) => {
        setEditingId(sender.id);
        setName(sender.name);
        setApiKey(sender.apiKey);
        setClientId(sender.clientId);
    };

    const handleCancelEdit = () => {
        setEditingId(null);
        setName('');
        setApiKey('');
        setClientId('');
    };

    if (!isOpen) return null;
    
    const inputClasses = "w-full bg-gray-900 border border-gray-600 rounded-md py-2 px-3 focus:outline-none focus:ring-2 focus:ring-teal-500 transition";

    return (
        <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4" onClick={onClose} role="dialog" aria-modal="true">
            <div 
                className="bg-gray-800 rounded-lg shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col"
                onClick={e => e.stopPropagation()}
            >
                <div className="flex justify-between items-center p-4 border-b border-gray-700">
                    <h2 className="text-xl font-bold text-teal-400 flex items-center gap-2">
                        <Icon name="users" />
                        Manage Senders
                    </h2>
                    <button onClick={onClose} className="text-gray-400 hover:text-white" aria-label="Close">
                        <Icon name="close" />
                    </button>
                </div>
                
                <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6 overflow-y-auto">
                    {/* Form Section */}
                    <div className="bg-gray-900/50 p-4 rounded-lg border border-gray-700 space-y-4">
                        <h3 className="font-semibold text-lg text-gray-200">{editingId ? 'Edit Sender' : 'Add New Sender'}</h3>
                         <div>
                            <label htmlFor="senderName" className="block text-sm font-medium text-gray-300 mb-1">Sender Name</label>
                            <input type="text" id="senderName" value={name} onChange={e => setName(e.target.value)} className={inputClasses} placeholder="e.g., Project X Account" />
                        </div>
                        <div>
                            <label htmlFor="apiKey" className="block text-sm font-medium text-gray-300 mb-1">Google API Key</label>
                            <input type="password" id="apiKey" value={apiKey} onChange={e => setApiKey(e.target.value)} className={inputClasses} />
                        </div>
                         <div>
                            <label htmlFor="clientId" className="block text-sm font-medium text-gray-300 mb-1">Google OAuth 2.0 Client ID</label>
                            <input type="password" id="clientId" value={clientId} onChange={e => setClientId(e.target.value)} className={inputClasses} />
                        </div>
                        <div className="flex gap-2">
                            {editingId && <button onClick={handleCancelEdit} className="w-full bg-gray-600 hover:bg-gray-500 text-white font-bold py-2 px-4 rounded-md transition">Cancel</button>}
                            <button onClick={handleSave} className="w-full bg-teal-600 hover:bg-teal-700 text-white font-bold py-2 px-4 rounded-md transition">{editingId ? 'Update' : 'Save'}</button>
                        </div>
                    </div>
                    {/* List Section */}
                    <div className="space-y-2">
                         <h3 className="font-semibold text-lg text-gray-200">Existing Senders</h3>
                         {senders.length > 0 ? (
                            <ul className="divide-y divide-gray-700 bg-gray-900/50 p-2 rounded-lg border border-gray-700 max-h-80 overflow-y-auto">
                                {senders.map(sender => (
                                    <li key={sender.id} className="p-2 flex justify-between items-center">
                                        <span className="font-medium text-gray-300">{sender.name}</span>
                                        <div className="flex gap-2">
                                            <button onClick={() => handleEdit(sender)} className="text-blue-400 hover:text-blue-300">Edit</button>
                                            <button onClick={() => window.confirm(`Are you sure you want to delete "${sender.name}"?`) && onDelete(sender.id)} className="text-red-400 hover:text-red-300">
                                                <Icon name="trash" className="w-5 h-5"/>
                                            </button>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                         ) : (
                            <p className="text-sm text-gray-500 text-center py-4">No senders configured yet.</p>
                         )}
                    </div>
                </div>
            </div>
        </div>
    );
};
