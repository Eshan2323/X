

import React, { useState, useEffect, useCallback } from 'react';
import type { AuthState, Sender } from '../types';
import { Icon } from './Icon';

const SCOPES = 'https://www.googleapis.com/auth/gmail.send https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile';

interface AuthManagerProps {
    auth: AuthState;
    setAuth: React.Dispatch<React.SetStateAction<AuthState>>;
    activeSender: Sender | null;
    senders: Sender[];
}

export const AuthManager: React.FC<AuthManagerProps> = ({ auth, setAuth, activeSender, senders }) => {
    const [isEmailCopied, setIsEmailCopied] = useState(false);
    
    const handleAuthClick = () => {
        if (auth.tokenClient) {
            // By always including the 'consent' prompt, we allow users to easily switch
            // between Google accounts if needed, which is good UX for this multi-sender app.
            auth.tokenClient.requestAccessToken({ prompt: 'consent' });
        }
    };

    const handleSignoutClick = () => {
        if (auth.gapi) {
            const token = auth.gapi.client.getToken();
            if (token !== null) {
                window.google.accounts.oauth2.revoke(token.access_token, () => {
                    auth.gapi.client.setToken('');
                    setAuth(prev => ({...prev, isSignedIn: false, user: null, authenticatedClientId: null }));
                });
                return;
            }
        }
         // Fallback for cases where there's no token or gapi, ensure state is clean
        setAuth(prev => ({...prev, isSignedIn: false, user: null, authenticatedClientId: null }));
    };

    const handleCopyEmail = () => {
        if (auth.user?.email) {
            navigator.clipboard.writeText(auth.user.email).then(() => {
                setIsEmailCopied(true);
                setTimeout(() => setIsEmailCopied(false), 2000);
            });
        }
    };
    
    const initClient = useCallback(async () => {
        if (!activeSender) {
             // If there's no active sender, we should clear any lingering gapi/tokenClient state.
             setAuth(prev => ({ ...prev, gapi: null, tokenClient: null }));
             return;
        }
        try {
            await window.gapi.client.init({
                apiKey: activeSender.apiKey,
                discoveryDocs: ["https://www.googleapis.com/discovery/v1/apis/gmail/v1/rest"],
            });
            const tokenClient = window.google.accounts.oauth2.initTokenClient({
                client_id: activeSender.clientId,
                scope: SCOPES,
                callback: async (tokenResponse) => {
                    if (tokenResponse.error) {
                        console.error('Token Error:', tokenResponse.error);
                        // Explicitly set to not signed in on error
                        setAuth(prev => ({ ...prev, isSignedIn: false, user: null, authenticatedClientId: null }));
                        return;
                    }
                    window.gapi.client.setToken(tokenResponse);
                     try {
                        const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
                            headers: {
                                'Authorization': `Bearer ${tokenResponse.access_token}`
                            }
                        });
                        if (!res.ok) {
                            throw new Error(`Failed to fetch user profile: ${res.statusText}`);
                        }
                        const userProfile = await res.json();
                        setAuth(prev => ({ ...prev, isSignedIn: true, user: userProfile, authenticatedClientId: activeSender.clientId }));
                    } catch (error) {
                        console.error('Failed to fetch user profile:', error);
                         setAuth(prev => ({ ...prev, isSignedIn: false, user: null, authenticatedClientId: null }));
                    }
                },
            });
            setAuth(prev => ({ ...prev, gapi: window.gapi, tokenClient: tokenClient }));

        } catch (error) {
            console.error("Error initializing gapi client:", error);
            // If init fails (e.g., bad API key), reflect this in the auth state
            setAuth({ isSignedIn: false, gapi: null, tokenClient: null, user: null, authenticatedClientId: null });
        }
    }, [activeSender, setAuth]);

    useEffect(() => {
        const loadGapi = () => {
           window.gapi.load('client', initClient);
        };
        
        if (window.gapi && window.google) {
          loadGapi();
        }
    }, [initClient]);
    
    const AuthButton = ({ onClick, children, className, disabled }: { onClick: () => void; children: React.ReactNode; className: string; disabled?: boolean; }) => (
        <button
            onClick={onClick}
            disabled={disabled}
            className={`flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white rounded-md focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-900 transition duration-150 ease-in-out disabled:bg-gray-600 disabled:cursor-not-allowed ${className}`}
        >
            {children}
        </button>
    );

    const authenticatedSender = auth.authenticatedClientId ? senders.find(s => s.clientId === auth.authenticatedClientId) : null;
    const isCorrectSenderAuthenticated = auth.isSignedIn && !!activeSender && auth.authenticatedClientId === activeSender.clientId;
    const isDifferentSenderAuthenticated = auth.isSignedIn && !!activeSender && auth.authenticatedClientId !== activeSender.clientId;

    return (
        <div className="bg-gray-800/50 rounded-lg p-4 mb-4 shadow-lg">
            <h2 className="font-semibold text-lg text-teal-400 flex items-center gap-2 mb-2">
                <Icon name="config" />
                Configuration
            </h2>
            <div className="flex items-center justify-between min-h-[56px]">
                {activeSender ? (
                    <>
                        <div className="flex items-center gap-6">
                            {isCorrectSenderAuthenticated && auth.user ? (
                                <div className="text-sm">
                                    <p className="text-gray-300 font-medium">{auth.user.name}</p>
                                    <div className="flex items-center gap-2">
                                        <p className="text-gray-400">{auth.user.email}</p>
                                        <button 
                                            onClick={handleCopyEmail} 
                                            className="text-gray-400 hover:text-white transition-colors duration-150" 
                                            title="Copy email address"
                                            aria-label="Copy email address"
                                        >
                                            {isEmailCopied ? 
                                                <Icon name="check" className="w-4 h-4 text-green-400" /> : 
                                                <Icon name="copy" className="w-4 h-4" />
                                            }
                                        </button>
                                    </div>
                                    <p className="text-xs text-gray-500 mt-1">Using Sender: <span className="font-semibold">{activeSender.name}</span></p>
                                </div>
                            ) : isDifferentSenderAuthenticated && auth.user ? (
                                <div className="text-sm">
                                    <p className="text-gray-300 font-medium">Signed in as {auth.user.name}</p>
                                    <p className="text-xs text-yellow-400 mt-1">
                                        Authenticated with: <span className="font-semibold">{authenticatedSender?.name || 'Unknown Sender'}</span>
                                    </p>
                                    <p className="text-xs text-yellow-400">
                                        This task requires: <span className="font-semibold">{activeSender.name}</span>
                                    </p>
                                </div>
                            ) : (
                                <p className="text-sm text-gray-400">
                                    Using Sender: <span className="font-semibold text-gray-200">{activeSender.name}</span>. Please sign in to send emails.
                                </p>
                            )}
                        </div>
                        {auth.isSignedIn && auth.user ? (
                             <div className="flex items-center gap-2">
                                <img src={auth.user.picture} alt="user avatar" className="w-10 h-10 rounded-full" />
                                {isDifferentSenderAuthenticated ? (
                                    <AuthButton onClick={handleAuthClick} className="bg-yellow-600 hover:bg-yellow-700 focus:ring-yellow-500">
                                        <Icon name="login" />
                                        Switch Account
                                    </AuthButton>
                                ) : (
                                    <AuthButton onClick={handleSignoutClick} className="bg-red-600 hover:bg-red-700 focus:ring-red-500">
                                        <Icon name="logout" />
                                        Sign Out
                                    </AuthButton>
                                )}
                            </div>
                        ) : (
                            <AuthButton onClick={handleAuthClick} disabled={!auth.gapi || !auth.tokenClient} className="bg-blue-600 hover:bg-blue-700 focus:ring-blue-500">
                                <Icon name="login" />
                                Sign In with Google
                            </AuthButton>
                        )}
                    </>
                ) : (
                    <p className="text-sm text-yellow-400 w-full text-center">
                        No sender configured for this task. Please select a sender in the composer below or add one via "Manage Senders".
                    </p>
                )}
            </div>
        </div>
    );
};