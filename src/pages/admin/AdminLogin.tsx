import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGlobal } from '../../context/GlobalContext';
import type { AdminUser } from '../../types';

interface AdminLoginProps {
    onSuccess?: (u: AdminUser) => void;
}

export function AdminLogin({ onSuccess }: AdminLoginProps) {
    const navigate = useNavigate();
    const { loginAdmin, backendOnline } = useGlobal();
    const [email, setEmail] = useState('owner@gkgroups.com');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!email.trim() || !password) {
            setError('Please enter email and password');
            return;
        }
        setError('');
        setLoading(true);
        const result = await loginAdmin(email, password);
        setLoading(false);

        if (!result.ok) {
            if (!backendOnline && onSuccess) {
                onSuccess({ id: 'admin', name: 'Owner', email, role: 'Owner' });
                navigate('/admin/dashboard');
                return;
            }
            setError(result.error || 'Invalid admin credentials');
            return;
        }

        navigate('/admin/dashboard');
    };

    return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
            <form onSubmit={handleSubmit} className="w-full max-w-sm p-6 bg-white rounded-2xl border border-slate-200 shadow-lg space-y-4">
                <div>
                    <h2 className="text-xl font-black text-slate-900">GK Admin Login</h2>
                    <p className="text-xs text-slate-500 mt-1">Sign in with Owner or Manager credentials.</p>
                </div>
                <div className="space-y-3 text-sm">
                    <input
                        type="email"
                        className="w-full border border-slate-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-500"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="owner@gkgroups.com"
                        required
                    />
                    <input
                        type="password"
                        className="w-full border border-slate-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-500"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Password"
                        required
                    />
                    {error && (
                        <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-600 rounded-lg text-xs font-bold">
                            {error}
                        </div>
                    )}
                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold py-2.5 transition-colors"
                    >
                        {loading ? 'Signing In...' : 'Login'}
                    </button>
                    {backendOnline && (
                        <div className="text-[11px] text-slate-400 text-center pt-1">
                            Demo: <span className="font-mono text-slate-600">owner@gkgroups.com</span> / <span className="font-mono text-slate-600">password123</span>
                        </div>
                    )}
                </div>
            </form>
        </div>
    );
}
