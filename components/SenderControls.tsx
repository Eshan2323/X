

import React from 'react';
import type { Task } from '../types';
import { Icon } from './Icon';

interface SenderControlsProps {
    task: Task;
    onTaskChange: (updates: Partial<Task>) => void;
    onSend: () => void;
    onStop: () => void;
    isSignedIn: boolean;
    isCorrectSender: boolean;
}

export const SenderControls: React.FC<SenderControlsProps> = ({ task, onTaskChange, onSend, onStop, isSignedIn, isCorrectSender }) => {
    const { state, sentCount, totalCount, recipients, sendDelay } = task;
    const isSending = state === 'sending';
    const progress = totalCount > 0 ? (sentCount / totalCount) * 100 : 0;

    const canSend = isSignedIn && isCorrectSender && recipients.length > 0 && !isSending;

    return (
        <div className="bg-gray-800/50 rounded-lg p-3 shadow-lg">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                <div className="space-y-2">
                    <h3 className="font-semibold text-lg">Status: 
                        <span className={`ml-2 font-bold capitalize ${isSending ? 'text-yellow-400' : 'text-green-400'}`}>
                            {isSending ? 'Sending...' : state}
                        </span>
                    </h3>
                    <div className="w-full bg-gray-700 rounded-full h-4">
                        <div 
                            className="bg-teal-500 h-4 rounded-full transition-all duration-500 ease-out" 
                            style={{ width: `${progress}%` }}
                        ></div>
                    </div>
                    <div className="flex justify-between items-center pt-1">
                        <div className="flex items-center gap-2" title="Delay between sending each email. Helps to avoid API rate limits. Set to 0 for maximum speed.">
                            <Icon name="clock" className="w-4 h-4 text-gray-400" />
                            <label htmlFor="sendDelay" className="text-sm font-medium text-gray-300 sr-only">Delay</label>
                            <input
                                type="number"
                                id="sendDelay"
                                value={sendDelay}
                                onChange={(e) => onTaskChange({ sendDelay: Math.max(0, parseInt(e.target.value, 10) || 0) })}
                                className="w-20 bg-gray-900 border border-gray-600 rounded-md py-1 px-2 text-white focus:outline-none focus:ring-2 focus:ring-teal-500 transition disabled:opacity-50"
                                disabled={isSending}
                                min="0"
                                step="50"
                                aria-label="Send delay in milliseconds"
                            />
                            <span className="text-xs text-gray-400">ms delay</span>
                        </div>
                        <p className="text-sm text-gray-400 text-right">{sentCount} / {totalCount} sent</p>
                    </div>
                </div>

                <div className="flex gap-4">
                    <button
                        onClick={onSend}
                        disabled={!canSend}
                        className="w-full bg-green-600 hover:bg-green-700 text-white font-bold py-3 px-4 rounded-md flex items-center justify-center gap-2 transition duration-150 disabled:bg-gray-600 disabled:cursor-not-allowed"
                    >
                        <Icon name="send" />
                        Send Emails
                    </button>
                    <button
                        onClick={onStop}
                        disabled={!isSending}
                        className="w-full bg-red-600 hover:bg-red-700 text-white font-bold py-3 px-4 rounded-md flex items-center justify-center gap-2 transition duration-150 disabled:bg-gray-600 disabled:cursor-not-allowed"
                    >
                        <Icon name="stop" />
                        Stop
                    </button>
                </div>
            </div>
            {!isSignedIn && <p className="text-center text-yellow-400 mt-3 text-sm">You must sign in to enable sending.</p>}
            {isSignedIn && recipients.length === 0 && <p className="text-center text-yellow-400 mt-3 text-sm">Please load recipients to enable sending.</p>}
            {isSignedIn && !isCorrectSender && <p className="text-center text-yellow-400 mt-3 text-sm">Wrong sender account signed in. Please switch accounts in the Configuration panel above.</p>}
        </div>
    );
};