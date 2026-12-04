import React from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import { LogIn, Megaphone, LogOut, Menu, X, Shield } from 'lucide-react';
import { useGlobal } from '../context/GlobalContext';

export function MainLayout() {
    const { user, logoutUser, cmsConfig } = useGlobal();
    const location = useLocation();
    const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

    const handleLogout = () => {
        logoutUser();
        setMobileMenuOpen(false);
    };

    const navLinkClass = (path: string) =>
        `font-bold transition-colors relative group ${location.pathname === path ? 'text-primary-600' : 'text-slate-600 hover:text-primary-600'}`;

    return (
        <div className="min-h-screen bg-slate-50 font-sans text-slate-900 flex flex-col relative overflow-x-clip">
            {/* Watermark */}
            <div className="watermark font-display">GK</div>

            {/* Background Pattern */}
            <div className="fixed inset-0 bg-pattern-dots opacity-30 pointer-events-none z-0" />

            {/* Header */}
            <header className="bg-white/90 backdrop-blur-md shadow-sm sticky top-0 z-50 border-b border-primary-100/50">
                <div className="container mx-auto px-4 h-20 flex items-center justify-between relative z-10">
                    <Link to="/" className="flex items-center gap-3 group">
                        <div className="w-12 h-12 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-xl flex items-center justify-center text-white font-display font-bold text-xl shadow-lg shadow-emerald-500/30 group-hover:scale-105 transition-transform duration-300">
                            GK
                        </div>
                        <div className="flex flex-col">
                            <span className="text-2xl font-display font-black bg-clip-text text-transparent bg-gradient-to-r from-emerald-600 to-teal-600 tracking-tight">
                                GK Groups
                            </span>
                            <span className="text-[10px] text-emerald-600 font-bold tracking-widest uppercase">Financial Services</span>
                        </div>
                    </Link>

                    {/* Desktop Nav */}
                    <div className="hidden md:flex items-center gap-8">
                        <nav className="flex items-center gap-6">
                            <Link to="/" className={navLinkClass('/')}>
                                Home
                                <span className="absolute bottom-0 left-0 w-0 h-0.5 bg-primary-500 transition-all duration-300 group-hover:w-full"></span>
                            </Link>
                            {user && (
                                <Link to="/dashboard" className={navLinkClass('/dashboard')}>
                                    Dashboard
                                    <span className="absolute bottom-0 left-0 w-0 h-0.5 bg-primary-500 transition-all duration-300 group-hover:w-full"></span>
                                </Link>
                            )}
                            <Link to="/contact" className={navLinkClass('/contact')}>
                                Contact
                                <span className="absolute bottom-0 left-0 w-0 h-0.5 bg-primary-500 transition-all duration-300 group-hover:w-full"></span>
                            </Link>
                            <Link to="/admin" className="text-slate-500 hover:text-slate-800 font-bold text-sm flex items-center gap-1.5 transition-colors">
                                <Shield className="w-4 h-4" /> Admin
                            </Link>
                        </nav>

                        <div className="h-8 w-px bg-slate-200"></div>

                        {user ? (
                            <div className="flex items-center gap-3">
                                <Link to="/dashboard" className="text-right hidden sm:block hover:opacity-80 transition-opacity">
                                    <div className="text-sm font-bold text-slate-900">{user.name}</div>
                                    <div className="text-xs text-primary-600 font-medium">{user.email || user.id}</div>
                                </Link>
                                <button
                                    onClick={handleLogout}
                                    className="p-2 bg-slate-100 hover:bg-red-50 text-slate-600 hover:text-red-600 rounded-xl transition-colors shadow-sm"
                                    title="Logout"
                                >
                                    <LogOut className="w-5 h-5" />
                                </button>
                            </div>
                        ) : (
                            <Link
                                to="/login"
                                className="btn-premium flex items-center gap-2 py-2.5 px-6 text-sm"
                            >
                                <LogIn className="w-4 h-4" />
                                Login
                            </Link>
                        )}
                    </div>

                    {/* Mobile Menu Button */}
                    <button
                        className="md:hidden p-2 text-slate-600 hover:bg-slate-100 rounded-lg"
                        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                        aria-label="Toggle Menu"
                    >
                        {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
                    </button>
                </div>

                {/* Mobile Menu */}
                {mobileMenuOpen && (
                    <div className="md:hidden absolute top-full left-0 w-full bg-white border-b border-slate-100 shadow-lg py-4 px-4 flex flex-col gap-3 animate-fade-in z-50">
                        <Link to="/" className="text-slate-600 font-bold py-2" onClick={() => setMobileMenuOpen(false)}>Home</Link>
                        {user && (
                            <Link to="/dashboard" className="text-slate-600 font-bold py-2" onClick={() => setMobileMenuOpen(false)}>Dashboard</Link>
                        )}
                        <Link to="/contact" className="text-slate-600 font-bold py-2" onClick={() => setMobileMenuOpen(false)}>Contact</Link>
                        <Link to="/admin" className="text-slate-600 font-bold py-2 flex items-center gap-2" onClick={() => setMobileMenuOpen(false)}>
                            <Shield className="w-4 h-4" /> Admin Portal
                        </Link>
                        {user ? (
                            <button onClick={handleLogout} className="text-red-600 font-bold py-2 text-left">Logout ({user.name})</button>
                        ) : (
                            <Link to="/login" className="text-primary-600 font-bold py-2" onClick={() => setMobileMenuOpen(false)}>Login</Link>
                        )}
                    </div>
                )}
            </header>

            <div className="flex-1 container mx-auto px-4 py-8 flex gap-8 relative z-10">
                {/* Main Content Area */}
                <main className="flex-1 min-w-0">
                    <Outlet />
                </main>

                {/* Right Sidebar (Driven by CMS Config) */}
                <aside className="w-80 hidden xl:flex flex-col gap-6 shrink-0">
                    {/* Advertisements */}
                    <div className="bg-gradient-to-br from-indigo-600 to-purple-700 rounded-3xl shadow-2xl shadow-indigo-500/30 p-8 text-white relative overflow-hidden group">
                        <div className="absolute top-0 right-0 w-40 h-40 bg-white/10 rounded-full -mr-20 -mt-20 blur-3xl group-hover:bg-white/20 transition-all duration-700"></div>
                        <div className="absolute bottom-0 left-0 w-32 h-32 bg-yellow-400/20 rounded-full -ml-16 -mb-16 blur-2xl"></div>

                        <div className="relative z-10">
                            <div className="inline-block px-3 py-1 bg-white/20 backdrop-blur-sm rounded-full text-xs font-bold mb-4 border border-white/10">
                                Limited Time
                            </div>
                            {cmsConfig.sidebar.adMediaUrl && (
                                <img
                                    src={cmsConfig.sidebar.adMediaUrl}
                                    alt="Featured Promotion"
                                    className="w-full h-32 object-cover rounded-2xl mb-4 border border-white/20"
                                />
                            )}
                            <div className="text-indigo-50 text-sm mb-6 font-medium leading-relaxed [&_h3]:font-display [&_h3]:font-black [&_h3]:text-2xl [&_h3]:text-white [&_h3]:mb-2 [&_strong]:text-yellow-300">
                                <ReactMarkdown>{cmsConfig.sidebar.ads}</ReactMarkdown>
                            </div>
                            <Link to="/loans" className="block w-full text-center py-3 bg-white text-indigo-700 rounded-xl text-sm font-bold shadow-lg hover:bg-indigo-50 transition-colors transform hover:-translate-y-1">
                                Apply Now
                            </Link>
                        </div>
                    </div>

                    {/* Announcements */}
                    <div className="bg-white/80 backdrop-blur-md rounded-3xl shadow-xl shadow-slate-200/50 border border-slate-100 p-6">
                        <div className="flex items-center gap-2 mb-5 text-indigo-600 font-bold uppercase tracking-wider text-xs">
                            <Megaphone className="w-4 h-4" />
                            Latest Updates
                        </div>
                        <div className="space-y-4 text-sm text-slate-700 leading-relaxed [&_h3]:text-sm [&_h3]:font-bold [&_h3]:text-slate-900 [&_h3]:mt-4 [&_h3]:first:mt-0 [&_h3]:mb-1 [&_p]:text-slate-600">
                            <ReactMarkdown>{cmsConfig.sidebar.announcements}</ReactMarkdown>
                        </div>
                    </div>
                </aside>
            </div>
        </div>
    );
}
