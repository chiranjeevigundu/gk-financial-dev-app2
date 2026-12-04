import React, { createContext, useContext, useState, useEffect, useMemo, useCallback, useRef } from 'react';
import type { ReactNode } from 'react';
import type {
    UserLite,
    AdminUser,
    AuctionConfig,
    AuctionState,
    PFMonthRow,
    ChitBatch,
    UserFinance,
    UserChit,
    UserLoan,
    Bidder,
    ForexRequest,
    CMSConfig,
    UserRequest
} from '../types';
import {
    authApi,
    usersApi,
    chitsApi,
    loansApi,
    auctionsApi,
    healthApi,
    type BackendUser,
    type BackendChit,
    type BackendLoan,
    type BackendBid,
    type BackendAuction
} from '../services/api';
import { connectSocket, disconnectSocket, getSocket } from '../services/socket';

interface GlobalContextType {
    // User state
    user: UserLite | null;
    setUser: React.Dispatch<React.SetStateAction<UserLite | null>>;
    // Admin state
    adminUser: AdminUser | null;
    setAdminUser: React.Dispatch<React.SetStateAction<AdminUser | null>>;
    // Backend & Socket status
    backendOnline: boolean;
    socketConnected: boolean;
    activeAuctionId: string | null;
    // Auth Actions
    loginUser: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
    registerUser: (data: { name: string; email: string; phone: string; password: string }) => Promise<{ ok: boolean; error?: string }>;
    loginAdmin: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
    logoutUser: () => void;
    logoutAdmin: () => void;
    refreshBackendData: () => Promise<void>;
    // Live Auction & Service Actions
    submitLiveBid: (increment: number) => Promise<{ ok: boolean; error?: string }>;
    startLiveAuctionTimer: (durationSeconds?: number) => Promise<void>;
    endLiveAuction: () => Promise<void>;
    joinChitBatch: (batchId: string) => Promise<{ ok: boolean; error?: string }>;
    applyForLoan: (amount: number, interestRate?: number, termMonths?: number) => Promise<{ ok: boolean; error?: string }>;
    // Auction config
    auctionConfig: AuctionConfig;
    setAuctionConfig: React.Dispatch<React.SetStateAction<AuctionConfig>>;
    // Auction state
    auctionState: AuctionState;
    setAuctionState: React.Dispatch<React.SetStateAction<AuctionState>>;
    // Personal Finance live data
    pfLive: Record<string, PFMonthRow>;
    setPfLive: React.Dispatch<React.SetStateAction<Record<string, PFMonthRow>>>;
    // Dashboard Data
    batches: ChitBatch[];
    setBatches: React.Dispatch<React.SetStateAction<ChitBatch[]>>;

    // Admin: Users
    allUsers: UserLite[];
    addUser: (user: UserLite) => void;
    updateUser: (id: string, data: Partial<UserLite>) => void;
    deleteUser: (id: string) => void;

    // Admin: Batches CRUD
    addBatch: (batch: ChitBatch) => void;
    updateBatch: (id: string, data: Partial<ChitBatch>) => void;
    deleteBatch: (id: string) => void;

    // Finance Data
    userFinance: UserFinance | null; // Derived for current user
    allUserFinances: Record<string, UserFinance>; // Master record
    updateUserFinance: (userId: string, data: UserFinance) => void;

    // Requests
    forexRequests: ForexRequest[];
    addForexRequest: (req: Omit<ForexRequest, 'id' | 'status' | 'date' | 'userId'>) => void;
    userRequests: UserRequest[];
    addUserRequest: (req: Omit<UserRequest, 'id' | 'status' | 'date'>) => void;
    updateUserRequest: (id: string, data: Partial<UserRequest>) => void;
    // Login Modal State
    showLoginModal: boolean;
    setShowLoginModal: React.Dispatch<React.SetStateAction<boolean>>;

    // Misc
    finalizeAuction: () => void;
    canBid: (userId: string, batchId: string) => boolean;
    syncAuctionResults: (batchId: string, resultData: { finalLoss: number, dividend: number, monthlyPayment: number, winnerId?: string, runningMonth: string }) => void;
    // CMS Config
    cmsConfig: CMSConfig;
    setCmsConfig: React.Dispatch<React.SetStateAction<CMSConfig>>;
}

const GlobalContext = createContext<GlobalContextType | undefined>(undefined);

const USER_TOKEN_KEY = 'gk_auth_token';
const ADMIN_TOKEN_KEY = 'gk_admin_token';

// Initial Fallback Mock Data
const INITIAL_USERS: UserLite[] = [
    {
        id: 'GK2025-0012', name: 'Ravi Kumar', services: ['Chits', 'Loans'],
        phone: '9876543210', altPhone: '9988776655', email: 'ravi@gkgroups.com', address: '123, Gandhi Nagar, Bangalore',
        bankDetails: { accountNumber: '1234567890', ifsc: 'SBIN0001234', bankName: 'SBI', branch: 'MG Road' },
        surity: { name: 'Suresh Kumar', phone: '9123456780', address: '456, Indiranagar, Bangalore', relation: 'Brother' }
    },
    { id: 'U-2', name: 'Anita Sharma', services: ['Chits'], email: 'anita@gkgroups.com', phone: '9876500001', address: '789, Jayanagar, Bangalore' },
    { id: 'U-3', name: 'Rajesh Patel', services: ['Chits', 'Forex'], email: 'rajesh@gkgroups.com', phone: '9876500002' },
    { id: 'U-4', name: 'Priya Singh', services: ['Chits', 'Stocks'], email: 'priya@gkgroups.com', phone: '9876500003' },
];

const INITIAL_FINANCE: Record<string, UserFinance> = {
    'GK2025-0012': {
        chits: [
            {
                batchId: 'GK-A1', batchName: 'Alpha Batch', value: 500000, term: 25, status: 'Active', bidWon: false, totalPaid: 220000, pendingAmount: 280000, installmentsPaid: 11,
                history: [{ month: 'Jan', amount: 20000, paidOn: '10 Jan', status: 'Paid' }]
            }
        ],
        loans: [
            { id: 'LN-01', type: 'Personal', amount: 200000, date: '15 Aug 2024', interestRate: 12, status: 'Active', pendingPrincipal: 180000, interestPaid: 12000, principalPaid: 20000, totalPending: 182000 }
        ],
        deposits: []
    }
};

const INITIAL_CMS_CONFIG: CMSConfig = {
    features: [
        { id: '1', label: 'Live Auction', icon: 'Gavel', path: '/chits', color: 'bg-indigo-600' },
        { id: '2', label: 'Chit Details', icon: 'List', path: '/chit-details', color: 'bg-emerald-600' },
        { id: '3', label: 'Monthly Payments', icon: 'Calendar', path: '/payments', color: 'bg-teal-600' },
        { id: '4', label: 'Personal Loans', icon: 'Banknote', path: '/loans', color: 'bg-amber-600' },
        { id: '5', label: 'Credit Cards', icon: 'CreditCard', path: '/credit-cards', color: 'bg-purple-600' },
        { id: '6', label: 'Stock Market', icon: 'TrendingUp', path: '/stocks', color: 'bg-sky-600' },
        { id: '7', label: 'Forex', icon: 'RefreshCw', path: '/forex', color: 'bg-rose-600' },
        { id: '8', label: 'Personal Portfolio', icon: 'PieChart', path: '/portfolio', color: 'bg-blue-600' },
    ],
    sidebar: {
        ads: '### Special Offer!\nGet 50% off on processing fees for new personal loans this month only.',
        announcements: '### System Maintenance\nScheduled maintenance on Sunday 2 AM - 4 AM.\n\n### New Feature\nWe have added Forex services!',
        adMediaUrl: ''
    },
    contact: {
        address: '123 Financial District, Main Road, Hyderabad, Telangana 500001',
        phone: '+91 93936 36060',
        secondaryPhone: '+91 88888 88888',
        email: 'support@gkgroups.com',
        about: 'GK Groups has been a trusted financial partner since 1993. Founded by Visionary Leader, we are committed to providing secure and reliable financial services to help you grow your wealth.'
    },
    ticker: 'Welcome to GK Groups - Your Trusted Financial Partner Since 1993',
    theme: {
        primaryColor: 'indigo',
        style: 'glassmorphic'
    }
};

// --- MAPPERS FROM BACKEND PRISMA ENTITIES ---
function mapBackendUser(u: BackendUser): UserLite {
    return {
        id: u.id,
        name: `${u.firstName} ${u.lastName}`.trim() || u.email,
        email: u.email,
        phone: u.phone || undefined,
        services: ['Chits', 'Loans'],
    };
}

function mapBackendChit(c: BackendChit): ChitBatch {
    const startMonth = c.startDate ? new Date(c.startDate).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }) : 'Current';
    return {
        id: c.id,
        name: c.name,
        value: Number(c.totalAmount) || 0,
        currentMonth: startMonth,
        subscription: Number(c.monthlyAmount) || 0,
        dividend: 0,
        status: c.status === 'COMPLETED' || c.status === 'CANCELLED' ? 'Completed' : 'Active',
        nextAuction: 'Live / Scheduled',
    };
}

function mapBackendChitToUserChit(c: BackendChit): UserChit {
    const value = Number(c.totalAmount) || 0;
    const monthly = Number(c.monthlyAmount) || 0;
    return {
        batchId: c.id,
        batchName: c.name,
        value,
        term: c.memberCount || 20,
        status: c.status === 'COMPLETED' || c.status === 'CANCELLED' ? 'Completed' : 'Active',
        startDate: c.startDate,
        endDate: c.endDate,
        bidWon: false,
        totalPaid: 0,
        pendingAmount: value,
        installmentsPaid: 0,
        currentMonthPayment: monthly,
        currentMonthDividend: 0,
        history: [],
    };
}

function mapBackendLoanToUserLoan(l: BackendLoan): UserLoan {
    const amount = Number(l.amount) || 0;
    const rate = Number(l.interestRate) || 0;
    const isClosed = l.status === 'COMPLETED' || l.status === 'REJECTED';
    return {
        id: l.id,
        type: 'Personal',
        amount,
        date: l.createdAt ? new Date(l.createdAt).toLocaleDateString('en-IN') : new Date().toLocaleDateString('en-IN'),
        endDate: l.dueDate ? new Date(l.dueDate).toLocaleDateString('en-IN') : undefined,
        interestRate: rate,
        status: isClosed ? 'Closed' : 'Active',
        pendingPrincipal: isClosed ? 0 : amount,
        interestPaid: 0,
        principalPaid: isClosed ? amount : 0,
        totalPending: isClosed ? 0 : amount,
        monthlyInterest: Math.round((amount * (rate / 100)) / 12),
        nextDueDate: l.dueDate ? new Date(l.dueDate).toLocaleDateString('en-IN') : undefined,
    };
}

function mapBackendBidsToBidders(bids: BackendBid[]): Bidder[] {
    const byUser = new Map<string, Bidder>();
    for (const b of bids) {
        const loss = Number(b.amount) || 0;
        const name = b.user ? `${b.user.firstName} ${b.user.lastName}`.trim() : b.userId;
        const existing = byUser.get(b.userId);
        if (!existing || loss > existing.loss) {
            byUser.set(b.userId, { userId: b.userId, name, loss });
        }
    }
    return Array.from(byUser.values()).sort((a, b) => b.loss - a.loss).slice(0, 3);
}

export function GlobalProvider({ children }: { children: ReactNode }) {
    // --- PERSISTENCE HELPERS ---
    const getStored = <T,>(key: string, def: T): T => {
        try {
            const s = localStorage.getItem(key);
            if (!s || s === 'undefined' || s === 'null') return def;
            return JSON.parse(s);
        } catch (e) {
            console.error(`Error parsing ${key}`, e);
            return def;
        }
    };

    const setStored = (key: string, val: unknown) => {
        try {
            localStorage.setItem(key, JSON.stringify(val));
        } catch (e) {
            console.error(`Error saving ${key}`, e);
        }
    };

    const [user, setUser] = useState<UserLite | null>(() => getStored('gk_user', null));
    const [adminUser, setAdminUser] = useState<AdminUser | null>(() => getStored('gk_adminUser', null));
    const [authToken, setAuthToken] = useState<string | null>(() => localStorage.getItem(USER_TOKEN_KEY));
    const [adminToken, setAdminToken] = useState<string | null>(() => localStorage.getItem(ADMIN_TOKEN_KEY));
    const [backendOnline, setBackendOnline] = useState(false);
    const [socketConnected, setSocketConnected] = useState(false);
    const [activeAuctionId, setActiveAuctionId] = useState<string | null>(null);
    const [showLoginModal, setShowLoginModal] = useState(false);

    // --- STATE ---
    const [rawAuctionConfig, setAuctionConfig] = useState<AuctionConfig>(() => getStored('gk_auctionConfig', {
        dateMonth: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
        startMonth: 'Jan', endMonth: 'Dec', runningMonth: 'Nov', term: 24, chitValue: 600000, lastBid: 0, commissionRate: 5, minLoss: 30000, monthlyPayment: 0,
        ticker: 'Welcome to GK Groups Chit Auction • Next batch opens at 4:30 PM', roomCode: 'GK-123456', joinedUsers: 0, joinedUsersList: INITIAL_USERS,
        activeBatchId: 'GK-A1', activeBatchName: 'Alpha Batch'
    }));

    const [auctionState, setAuctionState] = useState<AuctionState>(() => getStored('gk_auctionState', {
        secondsLeft: 600, running: false, finished: false, currentLoss: 30000, bidders: []
    }));

    const [allUsers, setAllUsers] = useState<UserLite[]>(() => getStored('gk_allUsers', INITIAL_USERS) || INITIAL_USERS);
    const [allUserFinances, setAllUserFinances] = useState<Record<string, UserFinance>>(() => getStored('gk_allUserFinances', INITIAL_FINANCE) || INITIAL_FINANCE);
    const [batches, setBatches] = useState<ChitBatch[]>(() => getStored('gk_batches', [
        { id: 'GK-A1', name: 'Alpha Batch', value: 500000, currentMonth: 'Nov', subscription: 20000, dividend: 500, status: 'Active', nextAuction: '10 Dec, 4:00 PM' }
    ]));

    const [pfLive, setPfLive] = useState<Record<string, PFMonthRow>>({});
    const [forexRequests, setForexRequests] = useState<ForexRequest[]>([]);
    const [userRequests, setUserRequests] = useState<UserRequest[]>(() => getStored('gk_userRequests', []));
    const [cmsConfig, setCmsConfig] = useState<CMSConfig>(() => {
        const stored = getStored('gk_cmsConfig', INITIAL_CMS_CONFIG);
        return {
            ...INITIAL_CMS_CONFIG,
            ...stored,
            features: stored.features?.length ? stored.features : INITIAL_CMS_CONFIG.features,
            sidebar: { ...INITIAL_CMS_CONFIG.sidebar, ...(stored.sidebar || {}) },
            contact: { ...INITIAL_CMS_CONFIG.contact, ...(stored.contact || {}) },
            theme: stored.theme || INITIAL_CMS_CONFIG.theme
        };
    });

    // Derived auctionConfig fields (avoids cascading setState in effects)
    const auctionConfig = useMemo<AuctionConfig>(() => ({
        ...rawAuctionConfig,
        joinedUsersList: allUsers,
        joinedUsers: allUsers.length,
        minLoss: Math.floor(rawAuctionConfig.chitValue * (rawAuctionConfig.commissionRate / 100)),
    }), [rawAuctionConfig, allUsers]);

    const effectiveAuctionState = useMemo<AuctionState>(() => ({
        ...auctionState,
        currentLoss: auctionState.running
            ? auctionState.currentLoss
            : Math.max(auctionState.currentLoss, auctionConfig.minLoss),
    }), [auctionState, auctionConfig.minLoss]);

    // --- BACKEND HYDRATION ---
    const applyAuctionFromBackend = useCallback((auction: BackendAuction) => {
        setActiveAuctionId(auction.id);
        const chitVal = Number(auction.chit?.totalAmount) || 100000;
        const minLoss = Math.floor(chitVal * 0.05);
        const mappedBidders = mapBackendBidsToBidders(auction.bids || []);
        const highestLoss = mappedBidders[0]?.loss || minLoss;

        setAuctionConfig(prev => ({
            ...prev,
            activeBatchId: auction.chitId,
            activeBatchName: auction.chit?.name || prev.activeBatchName,
            chitValue: chitVal,
            term: auction.chit?.memberCount || prev.term,
            runningMonth: `Month ${auction.month}`,
        }));

        setAuctionState(prev => ({
            ...prev,
            running: auction.status === 'ACTIVE',
            finished: auction.status === 'ENDED',
            currentLoss: Math.max(highestLoss, minLoss),
            bidders: mappedBidders,
            winner: auction.status === 'ENDED' && auction.winner ? {
                userId: auction.winner.id,
                name: `${auction.winner.firstName} ${auction.winner.lastName}`.trim(),
                winnerLoss: Math.max(Number(auction.winningBid || 0) - minLoss, 0),
                finalLoss: Number(auction.winningBid || 0),
                monthInHand: Math.max(chitVal - Number(auction.winningBid || 0), 0),
            } : prev.winner,
        }));
    }, []);

    const currentUserId = user?.id;
    const didRestoreSession = useRef(false);

    const refreshBackendData = useCallback(async (overrideToken?: string | null, overrideAdminToken?: string | null, overrideUserId?: string) => {
        const activeTok = overrideAdminToken ?? adminToken ?? overrideToken ?? authToken;
        if (!activeTok) return;

        try {
            const [allChits, allAuctions] = await Promise.all([
                chitsApi.getAll(activeTok),
                auctionsApi.getAll(activeTok),
            ]);

            setBackendOnline(true);

            if (allChits.length > 0) {
                setBatches(allChits.map(mapBackendChit));
            }

            const preferredAuction =
                allAuctions.find(a => a.status === 'ACTIVE') ||
                allAuctions.find(a => a.status === 'WAITING') ||
                allAuctions[0];
            if (preferredAuction) {
                applyAuctionFromBackend(preferredAuction);
            }

            const effectiveUserTok = overrideToken ?? authToken;
            const effectiveUserId = overrideUserId ?? currentUserId;
            if (effectiveUserTok && effectiveUserId) {
                const [myChits, myLoans] = await Promise.all([
                    chitsApi.getMyChits(effectiveUserTok),
                    loansApi.getMyLoans(effectiveUserTok),
                ]);
                setAllUserFinances(prev => ({
                    ...prev,
                    [effectiveUserId]: {
                        chits: myChits.map(mapBackendChitToUserChit),
                        loans: myLoans.map(mapBackendLoanToUserLoan),
                        deposits: prev[effectiveUserId]?.deposits || [],
                    }
                }));
            }

            const effectiveAdminTok = overrideAdminToken ?? adminToken;
            if (effectiveAdminTok) {
                const [backendUsers, backendLoans] = await Promise.all([
                    usersApi.getAll(effectiveAdminTok),
                    loansApi.getAll(effectiveAdminTok),
                ]);
                if (backendUsers.length > 0) {
                    setAllUsers(backendUsers.map(mapBackendUser));
                }
                setAllUserFinances(prev => {
                    const next = { ...prev };
                    for (const u of backendUsers) {
                        const existing = next[u.id] || { chits: [], loans: [], deposits: [] };
                        const userLoans = backendLoans
                            .filter(l => l.userId === u.id)
                            .map(mapBackendLoanToUserLoan);
                        next[u.id] = { ...existing, loans: userLoans };
                    }
                    return next;
                });
            }
        } catch (err) {
            console.warn('Backend sync skipped or failed:', err);
        }
    }, [adminToken, authToken, currentUserId, applyAuctionFromBackend]);

    // Check backend health and restore saved JWT sessions on mount
    useEffect(() => {
        if (didRestoreSession.current) return;
        didRestoreSession.current = true;
        let cancelled = false;
        (async () => {
            const healthy = await healthApi.check();
            if (!cancelled) setBackendOnline(healthy);
            if (!healthy) return;

            const savedUserTok = localStorage.getItem(USER_TOKEN_KEY);
            if (savedUserTok) {
                try {
                    const me = await authApi.getMe(savedUserTok);
                    if (!cancelled) {
                        const mapped = mapBackendUser(me);
                        setUser(mapped);
                        await refreshBackendData(savedUserTok, null, mapped.id);
                    }
                } catch {
                    localStorage.removeItem(USER_TOKEN_KEY);
                    if (!cancelled) setAuthToken(null);
                }
            }

            const savedAdminTok = localStorage.getItem(ADMIN_TOKEN_KEY);
            if (savedAdminTok) {
                try {
                    const me = await authApi.getMe(savedAdminTok);
                    if (!cancelled && (me.role === 'OWNER' || me.role === 'MANAGER')) {
                        setAdminUser({
                            id: me.id,
                            name: `${me.firstName} ${me.lastName}`.trim() || me.email,
                            email: me.email,
                            role: me.role === 'OWNER' ? 'Owner' : 'Manager',
                        });
                        await refreshBackendData(null, savedAdminTok);
                    }
                } catch {
                    localStorage.removeItem(ADMIN_TOKEN_KEY);
                    if (!cancelled) setAdminToken(null);
                }
            }
        })();
        return () => { cancelled = true; };
    }, [refreshBackendData]);

    // --- SOCKET.IO REAL-TIME CONNECTION ---
    const activeSocketToken = adminToken || authToken;
    useEffect(() => {
        if (!activeSocketToken || !backendOnline) {
            disconnectSocket();
            return;
        }

        const socket = connectSocket(activeSocketToken);

        const onConnect = () => {
            setSocketConnected(true);
            socket.emit('subscribe-dashboard');
            if (activeAuctionId) {
                socket.emit('join-auction', { auctionId: activeAuctionId, roomCode: auctionConfig.roomCode });
            }
        };

        const onDisconnect = () => setSocketConnected(false);

        const onAuctionState = (payload: { auction: BackendAuction; bids: BackendBid[] }) => {
            if (payload.auction) {
                applyAuctionFromBackend({ ...payload.auction, bids: payload.bids });
            }
        };

        const onNewBid = (payload: { bid: BackendBid }) => {
            const b = payload.bid;
            if (!b) return;
            const amount = Number(b.amount) || 0;
            const name = b.user ? `${b.user.firstName} ${b.user.lastName}`.trim() : b.userId;
            setAuctionState(prev => {
                const me: Bidder = { userId: b.userId, name, loss: amount };
                const others = prev.bidders.filter(x => x.userId !== b.userId);
                const updated = [me, ...others].sort((a, c) => c.loss - a.loss).slice(0, 3);
                return { ...prev, currentLoss: Math.max(prev.currentLoss, amount), bidders: updated };
            });
        };

        const onTimerStarted = (payload: { duration: number }) => {
            const secs = Math.max(1, Math.round((payload.duration || 600000) / 1000));
            setAuctionState(prev => ({
                ...prev,
                running: true,
                finished: false,
                secondsLeft: secs,
                endTime: Date.now() + secs * 1000,
            }));
        };

        const onTimerUpdate = (payload: { timeLeft: number; isRunning: boolean }) => {
            const secs = Math.max(0, Math.ceil((payload.timeLeft || 0) / 1000));
            setAuctionState(prev => ({
                ...prev,
                secondsLeft: secs,
                running: payload.isRunning,
            }));
        };

        const onAuctionStarted = () => {
            setAuctionState(prev => ({ ...prev, running: true, finished: false }));
        };

        const onAuctionEnded = () => {
            setAuctionState(prev => ({ ...prev, running: false, finished: true, secondsLeft: 0 }));
            void refreshBackendData();
        };

        const onDashboardUpdated = () => {
            void refreshBackendData();
        };

        socket.on('connect', onConnect);
        socket.on('disconnect', onDisconnect);
        socket.on('auction-state', onAuctionState);
        socket.on('new-bid', onNewBid);
        socket.on('timer-started', onTimerStarted);
        socket.on('timer-update', onTimerUpdate);
        socket.on('timer-ended', onAuctionEnded);
        socket.on('auction-started', onAuctionStarted);
        socket.on('auction-ended', onAuctionEnded);
        socket.on('dashboard-updated', onDashboardUpdated);

        if (socket.connected) {
            onConnect();
        }

        return () => {
            socket.off('connect', onConnect);
            socket.off('disconnect', onDisconnect);
            socket.off('auction-state', onAuctionState);
            socket.off('new-bid', onNewBid);
            socket.off('timer-started', onTimerStarted);
            socket.off('timer-update', onTimerUpdate);
            socket.off('timer-ended', onAuctionEnded);
            socket.off('auction-started', onAuctionStarted);
            socket.off('auction-ended', onAuctionEnded);
            socket.off('dashboard-updated', onDashboardUpdated);
        };
    }, [activeSocketToken, backendOnline, activeAuctionId, auctionConfig.roomCode, applyAuctionFromBackend, refreshBackendData]);

    // --- SYNC EFFECTS ---
    useEffect(() => { setStored('gk_user', user); }, [user]);
    useEffect(() => { setStored('gk_adminUser', adminUser); }, [adminUser]);
    useEffect(() => { setStored('gk_auctionConfig', auctionConfig); }, [auctionConfig]);
    useEffect(() => { setStored('gk_auctionState', auctionState); }, [auctionState]);
    useEffect(() => { setStored('gk_allUsers', allUsers); }, [allUsers]);
    useEffect(() => { setStored('gk_allUserFinances', allUserFinances); }, [allUserFinances]);
    useEffect(() => { setStored('gk_batches', batches); }, [batches]);
    useEffect(() => { setStored('gk_cmsConfig', cmsConfig); }, [cmsConfig]);
    useEffect(() => { setStored('gk_userRequests', userRequests); }, [userRequests]);

    // Listen for storage events (Cross-Tab Sync)
    useEffect(() => {
        const handleStorage = (e: StorageEvent) => {
            if (!e.newValue) return;
            try {
                if (e.key === 'gk_auctionState') setAuctionState(JSON.parse(e.newValue));
                if (e.key === 'gk_auctionConfig') setAuctionConfig(JSON.parse(e.newValue));
                if (e.key === 'gk_allUsers') setAllUsers(JSON.parse(e.newValue));
                if (e.key === 'gk_allUserFinances') setAllUserFinances(JSON.parse(e.newValue));
                if (e.key === 'gk_batches') setBatches(JSON.parse(e.newValue));
                if (e.key === 'gk_cmsConfig') setCmsConfig(JSON.parse(e.newValue));
                if (e.key === 'gk_userRequests') setUserRequests(JSON.parse(e.newValue));
            } catch (err) {
                console.error(`Error syncing storage key ${e.key}`, err);
            }
        };
        window.addEventListener('storage', handleStorage);
        return () => window.removeEventListener('storage', handleStorage);
    }, []);

    const computeFinalizedState = useCallback((prev: AuctionState, chitValue: number, minLoss: number): AuctionState => {
        if (prev.finished) return prev;
        const top = prev.bidders[0];
        const finalLoss = top ? top.loss : minLoss;
        const winnerLoss = top ? Math.max(top.loss - minLoss, 0) : 0;
        const monthInHand = Math.max(chitValue - finalLoss, 0);
        const winner = top ? { userId: top.userId, name: top.name, winnerLoss, finalLoss, monthInHand } : undefined;
        return { ...prev, secondsLeft: 0, running: false, finished: true, winner };
    }, []);

    // Timer Logic (Timestamp based for Sync)
    useEffect(() => {
        if (!auctionState.running || auctionState.finished) return;

        const targetEndTime = auctionState.endTime ?? (Date.now() + 10 * 60 * 1000);

        const t = setInterval(() => {
            const now = Date.now();
            const left = Math.max(0, Math.ceil((targetEndTime - now) / 1000));

            setAuctionState(prev => {
                if (left === 0) {
                    return computeFinalizedState(prev, auctionConfig.chitValue, auctionConfig.minLoss);
                }
                return { ...prev, endTime: targetEndTime, secondsLeft: left };
            });
        }, 1000);

        return () => clearInterval(t);
    }, [auctionState.running, auctionState.finished, auctionState.endTime, auctionConfig.chitValue, auctionConfig.minLoss, computeFinalizedState]);

    // Derived User Finance
    const userFinance = user ? (allUserFinances[user.id] || { chits: [], loans: [], deposits: [] }) : null;

    // --- AUTH ACTIONS ---
    const loginUser = async (email: string, password: string): Promise<{ ok: boolean; error?: string }> => {
        const trimmed = email.trim();
        try {
            const { user: backendUser, token } = await authApi.login(trimmed, password);
            localStorage.setItem(USER_TOKEN_KEY, token);
            setAuthToken(token);
            const mapped = mapBackendUser(backendUser);
            setUser(mapped);
            setBackendOnline(true);
            await refreshBackendData(token, null, mapped.id);
            return { ok: true };
        } catch (err) {
            // Fallback to local mock user if backend is offline and input isn't an email
            if (!backendOnline && !trimmed.includes('@')) {
                const matched = allUsers.find(u => u.id.toLowerCase() === trimmed.toLowerCase());
                setUser(matched || { id: trimmed, name: 'Demo User', services: ['Chits', 'Loans'], phone: '9876543210' });
                return { ok: true };
            }
            return { ok: false, error: err instanceof Error ? err.message : 'Login failed' };
        }
    };

    const registerUser = async (data: { name: string; email: string; phone: string; password: string }): Promise<{ ok: boolean; error?: string }> => {
        const parts = data.name.trim().split(/\s+/);
        const firstName = parts[0] || 'User';
        const lastName = parts.slice(1).join(' ') || 'Member';
        try {
            const { user: backendUser, token } = await authApi.register({
                email: data.email.trim(),
                password: data.password,
                firstName,
                lastName,
                phone: data.phone.trim() || undefined,
            });
            localStorage.setItem(USER_TOKEN_KEY, token);
            setAuthToken(token);
            const mapped = mapBackendUser(backendUser);
            setUser(mapped);
            setBackendOnline(true);
            await refreshBackendData(token, null, mapped.id);
            return { ok: true };
        } catch (err) {
            return { ok: false, error: err instanceof Error ? err.message : 'Registration failed' };
        }
    };

    const loginAdmin = async (email: string, password: string): Promise<{ ok: boolean; error?: string }> => {
        try {
            const { user: backendUser, token } = await authApi.login(email.trim(), password);
            if (backendUser.role !== 'OWNER' && backendUser.role !== 'MANAGER') {
                return { ok: false, error: 'Admin privileges (Owner or Manager) required.' };
            }
            localStorage.setItem(ADMIN_TOKEN_KEY, token);
            setAdminToken(token);
            setAdminUser({
                id: backendUser.id,
                name: `${backendUser.firstName} ${backendUser.lastName}`.trim() || backendUser.email,
                email: backendUser.email,
                role: backendUser.role === 'OWNER' ? 'Owner' : 'Manager',
            });
            setBackendOnline(true);
            await refreshBackendData(null, token);
            return { ok: true };
        } catch (err) {
            return { ok: false, error: err instanceof Error ? err.message : 'Admin login failed' };
        }
    };

    const logoutUser = () => {
        localStorage.removeItem(USER_TOKEN_KEY);
        setAuthToken(null);
        setUser(null);
        if (!adminToken) disconnectSocket();
    };

    const logoutAdmin = () => {
        localStorage.removeItem(ADMIN_TOKEN_KEY);
        setAdminToken(null);
        setAdminUser(null);
        if (!authToken) disconnectSocket();
    };

    // --- LIVE AUCTION & SERVICE ACTIONS ---
    const submitLiveBid = async (increment: number): Promise<{ ok: boolean; error?: string }> => {
        const activeId = adminUser ? adminUser.id : (user?.id || '');
        const activeName = adminUser ? adminUser.name : (user?.name || '');
        const nextCurrentLoss = effectiveAuctionState.currentLoss + increment;
        const tok = adminToken || authToken;

        if (backendOnline && tok && activeAuctionId) {
            try {
                await auctionsApi.placeBid(tok, activeAuctionId, nextCurrentLoss, increment);
                // Optimistic update (Socket.IO new-bid also deduplicates by userId)
                setAuctionState(prev => {
                    const me: Bidder = { userId: activeId, name: activeName, loss: nextCurrentLoss };
                    const others = prev.bidders.filter(b => b.userId !== activeId);
                    const updated = [me, ...others].sort((a, b) => b.loss - a.loss).slice(0, 3);
                    return { ...prev, bidders: updated, currentLoss: nextCurrentLoss };
                });
                return { ok: true };
            } catch (err) {
                return { ok: false, error: err instanceof Error ? err.message : 'Failed to place bid' };
            }
        }

        // Offline local fallback
        setAuctionState(prev => {
            const nextLoss = prev.currentLoss + increment;
            const me: Bidder = { userId: activeId, name: activeName, loss: nextLoss };
            const others = prev.bidders.filter(b => b.userId !== activeId);
            const updated = [me, ...others].sort((a, b) => b.loss - a.loss).slice(0, 3);
            return { ...prev, bidders: updated, currentLoss: nextLoss };
        });
        return { ok: true };
    };

    const startLiveAuctionTimer = async (durationSeconds = 600) => {
        const tok = adminToken || authToken;
        if (backendOnline && tok && activeAuctionId) {
            try {
                await auctionsApi.start(tok, activeAuctionId);
            } catch {
                // Auction may already be ACTIVE
            }
            const socket = getSocket();
            if (socket?.connected) {
                socket.emit('start-timer', { auctionId: activeAuctionId, duration: durationSeconds * 1000 });
            }
        }
        setAuctionState(prev => ({
            ...prev,
            running: true,
            finished: false,
            secondsLeft: durationSeconds,
            endTime: Date.now() + durationSeconds * 1000,
            winner: prev.finished ? undefined : prev.winner,
        }));
    };

    const endLiveAuction = async () => {
        const tok = adminToken || authToken;
        if (backendOnline && tok && activeAuctionId) {
            try {
                await auctionsApi.end(tok, activeAuctionId);
            } catch (err) {
                console.warn('End auction API error:', err);
            }
        }
        setAuctionState(prev => computeFinalizedState(prev, auctionConfig.chitValue, auctionConfig.minLoss));
    };

    const joinChitBatch = async (batchId: string): Promise<{ ok: boolean; error?: string }> => {
        if (!user) return { ok: false, error: 'Please log in first.' };
        if (backendOnline && authToken) {
            try {
                await chitsApi.join(authToken, batchId);
                await refreshBackendData();
                return { ok: true };
            } catch (err) {
                return { ok: false, error: err instanceof Error ? err.message : 'Could not join chit batch' };
            }
        }
        return { ok: true };
    };

    const applyForLoan = async (amount: number, interestRate = 12, termMonths = 12): Promise<{ ok: boolean; error?: string }> => {
        if (!user) return { ok: false, error: 'Please log in first.' };
        if (backendOnline && authToken) {
            try {
                await loansApi.create(authToken, {
                    userId: user.id,
                    amount,
                    interestRate,
                    termMonths,
                });
                await refreshBackendData();
                return { ok: true };
            } catch (err) {
                return { ok: false, error: err instanceof Error ? err.message : 'Could not submit loan application' };
            }
        }
        return { ok: true };
    };

    // --- ACTIONS ---
    const addForexRequest = (req: Omit<ForexRequest, 'id' | 'status' | 'date' | 'userId'>) => {
        if (!user) return;
        const newReq: ForexRequest = { ...req, id: `FX-${Date.now()}`, userId: user.id, status: 'Pending', date: new Date().toLocaleDateString() };
        setForexRequests(prev => [newReq, ...prev]);
    };

    const addUserRequest = (req: Omit<UserRequest, 'id' | 'status' | 'date'>) => {
        const newReq: UserRequest = {
            ...req,
            id: `REQ-${Date.now()}`,
            status: 'Pending',
            date: new Date().toLocaleDateString()
        };
        setUserRequests(prev => [newReq, ...prev]);
    };

    const updateUserRequest = (id: string, data: Partial<UserRequest>) => {
        setUserRequests(prev => prev.map(r => r.id === id ? { ...r, ...data } : r));
    };

    const addUser = (u: UserLite) => {
        setAllUsers(prev => [...prev, u]);
        if (backendOnline && adminToken && u.email) {
            const parts = u.name.trim().split(/\s+/);
            void usersApi.create(adminToken, {
                email: u.email,
                password: 'password123',
                firstName: parts[0] || 'User',
                lastName: parts.slice(1).join(' ') || 'Member',
                phone: u.phone,
                role: 'USER',
            }).then(() => refreshBackendData()).catch(err => console.warn('Create user API error:', err));
        }
    };

    const updateUser = (id: string, data: Partial<UserLite>) => {
        setAllUsers(prev => prev.map(u => u.id === id ? { ...u, ...data } : u));
        if (backendOnline && adminToken) {
            const parts = data.name ? data.name.trim().split(/\s+/) : undefined;
            void usersApi.update(adminToken, id, {
                ...(parts ? { firstName: parts[0], lastName: parts.slice(1).join(' ') || 'Member' } : {}),
                ...(data.phone !== undefined ? { phone: data.phone } : {}),
            }).catch(err => console.warn('Update user API error:', err));
        }
    };

    const deleteUser = (id: string) => {
        setAllUsers(prev => prev.filter(u => u.id !== id));
        if (backendOnline && adminToken) {
            void usersApi.delete(adminToken, id).catch(err => console.warn('Delete user API error:', err));
        }
    };

    const addBatch = (b: ChitBatch) => {
        setBatches(prev => [...prev, b]);
        if (backendOnline && adminToken) {
            const start = new Date();
            const end = new Date();
            end.setMonth(end.getMonth() + 20);
            void chitsApi.create(adminToken, {
                name: b.name,
                totalAmount: Number(b.value) || 100000,
                memberCount: 20,
                monthlyAmount: Number(b.subscription) || 5000,
                startDate: start.toISOString(),
                endDate: end.toISOString(),
            }).then(() => refreshBackendData()).catch(err => console.warn('Create chit API error:', err));
        }
    };

    const updateBatch = (id: string, data: Partial<ChitBatch>) => {
        setBatches(prev => prev.map(b => b.id === id ? { ...b, ...data } : b));
        if (backendOnline && adminToken) {
            void chitsApi.update(adminToken, id, {
                ...(data.name ? { name: data.name } : {}),
                ...(data.value ? { totalAmount: Number(data.value) } : {}),
                ...(data.subscription ? { monthlyAmount: Number(data.subscription) } : {}),
            }).catch(err => console.warn('Update chit API error:', err));
        }
    };

    const deleteBatch = (id: string) => {
        setBatches(prev => prev.filter(b => b.id !== id));
        if (backendOnline && adminToken) {
            void chitsApi.delete(adminToken, id).catch(err => console.warn('Delete chit API error:', err));
        }
    };

    const updateUserFinance = (userId: string, data: UserFinance) => setAllUserFinances(prev => ({ ...prev, [userId]: data }));

    const finalizeAuction = useCallback(() => {
        setAuctionState(prev => computeFinalizedState(prev, auctionConfig.chitValue, auctionConfig.minLoss));
    }, [auctionConfig.chitValue, auctionConfig.minLoss, computeFinalizedState]);

    const syncAuctionResults = (batchId: string, resultData: { finalLoss: number, dividend: number, monthlyPayment: number, winnerId?: string, runningMonth: string }) => {
        setAllUserFinances(prevStore => {
            const nextStore = { ...prevStore };

            Object.keys(nextStore).forEach(userId => {
                const userFin = nextStore[userId];
                const chitIndex = userFin.chits.findIndex(c => c.batchId === batchId && c.status === 'Active');

                if (chitIndex !== -1) {
                    const chit = { ...userFin.chits[chitIndex] };

                    const newHistoryRow = {
                        month: resultData.runningMonth,
                        amount: resultData.monthlyPayment,
                        status: 'Pending' as const
                    };
                    chit.history = [...chit.history, newHistoryRow];

                    chit.totalProfit = (chit.totalProfit || 0) + resultData.dividend;
                    chit.currentMonthPayment = resultData.monthlyPayment;
                    chit.currentMonthDividend = resultData.dividend;
                    chit.pendingAmount = (chit.pendingAmount || 0) + resultData.monthlyPayment;

                    if (userId === resultData.winnerId) {
                        chit.bidWon = true;
                        chit.bidMonth = resultData.runningMonth;
                        chit.bidAmount = resultData.finalLoss;
                        chit.bidsInHand = Math.max((chit.bidsInHand ?? 1) - 1, 0);
                        chit.totalLoss = resultData.finalLoss;
                    } else if (!chit.bidWon) {
                        chit.bidsInHand = 1;
                    }

                    const updatedChits = [...userFin.chits];
                    updatedChits[chitIndex] = chit;
                    nextStore[userId] = { ...userFin, chits: updatedChits };
                }
            });

            return nextStore;
        });

        setAuctionState({
            secondsLeft: 600,
            endTime: undefined,
            running: false,
            finished: false,
            currentLoss: Math.floor(auctionConfig.chitValue * (auctionConfig.commissionRate / 100)),
            bidders: [],
        });
    };

    // Validation: Can user bid?
    const canBid = (userId: string, batchId: string): boolean => {
        if (adminUser || userId.startsWith('ADMIN')) return true;
        const userFin = allUserFinances[userId];
        if (!userFin) return false;
        const chit = userFin.chits.find(c => c.batchId === batchId && c.status === 'Active');
        if (!chit) return false;
        if (chit.bidWon) return false;
        return true;
    };

    return (
        <GlobalContext.Provider value={{
            user, setUser, adminUser, setAdminUser, showLoginModal, setShowLoginModal,
            backendOnline, socketConnected, activeAuctionId,
            loginUser, registerUser, loginAdmin, logoutUser, logoutAdmin, refreshBackendData,
            submitLiveBid, startLiveAuctionTimer, endLiveAuction, joinChitBatch, applyForLoan,
            auctionConfig, setAuctionConfig, auctionState: effectiveAuctionState, setAuctionState,
            pfLive, setPfLive, batches, setBatches,
            allUsers, addUser, updateUser, deleteUser,
            addBatch, updateBatch, deleteBatch,
            userFinance, allUserFinances, updateUserFinance,
            forexRequests, addForexRequest, finalizeAuction, syncAuctionResults, canBid,
            cmsConfig, setCmsConfig,
            userRequests, addUserRequest, updateUserRequest
        }}>
            {children}
        </GlobalContext.Provider>
    );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useGlobal() {
    const context = useContext(GlobalContext);
    if (context === undefined) throw new Error('useGlobal must be used within a GlobalProvider');
    return context;
}
