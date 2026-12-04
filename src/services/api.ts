const API_BASE = import.meta.env.VITE_API_URL || '/api';

export interface BackendUser {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    phone?: string | null;
    role: 'OWNER' | 'MANAGER' | 'USER';
    isActive: boolean;
    createdAt?: string;
}

export interface BackendChit {
    id: string;
    name: string;
    description?: string | null;
    totalAmount: number;
    memberCount: number;
    monthlyAmount: number;
    startDate: string;
    endDate: string;
    status: 'DRAFT' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
    _count?: {
        memberships?: number;
        auctions?: number;
    };
}

export interface BackendBid {
    id: string;
    auctionId: string;
    userId: string;
    amount: number;
    increment: number;
    timestamp: string;
    user?: {
        id: string;
        firstName: string;
        lastName: string;
        email?: string;
    };
}

export interface BackendAuction {
    id: string;
    chitId: string;
    month: number;
    status: 'WAITING' | 'ACTIVE' | 'ENDED' | 'CANCELLED';
    startTime?: string | null;
    endTime?: string | null;
    winnerId?: string | null;
    winningBid?: number | null;
    chit?: {
        id: string;
        name: string;
        totalAmount: number;
        monthlyAmount: number;
        memberCount?: number;
    };
    winner?: {
        id: string;
        firstName: string;
        lastName: string;
        email?: string;
    } | null;
    bids?: BackendBid[];
}

export interface BackendLoan {
    id: string;
    userId: string;
    amount: number;
    interestRate: number;
    termMonths: number;
    status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'ACTIVE' | 'COMPLETED' | 'DEFAULTED';
    approvedAt?: string | null;
    dueDate?: string | null;
    createdAt?: string;
    user?: {
        id: string;
        firstName: string;
        lastName: string;
        email: string;
    };
}

interface ApiResponse<T> {
    success: boolean;
    message?: string;
    data?: T;
    errors?: Array<{ message: string }>;
}

async function apiFetch<T>(
    path: string,
    options: RequestInit = {},
    token?: string | null
): Promise<ApiResponse<T>> {
    const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(options.headers as Record<string, string> | undefined),
    };
    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    const res = await fetch(`${API_BASE}${path}`, {
        ...options,
        headers,
    });

    const json = (await res.json().catch(() => ({}))) as ApiResponse<T>;
    if (!res.ok) {
        const firstIssue = json.errors?.[0]?.message;
        throw new Error(firstIssue || json.message || `Request failed (${res.status})`);
    }
    return json;
}

export const healthApi = {
    async check(): Promise<boolean> {
        try {
            const res = await fetch('/health');
            return res.ok;
        } catch {
            return false;
        }
    },
};

export const authApi = {
    async login(email: string, password: string) {
        const res = await apiFetch<{ user: BackendUser; token: string }>('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email, password }),
        });
        return res.data!;
    },

    async register(payload: {
        email: string;
        password: string;
        firstName: string;
        lastName: string;
        phone?: string;
    }) {
        const res = await apiFetch<{ user: BackendUser; token: string }>('/auth/register', {
            method: 'POST',
            body: JSON.stringify(payload),
        });
        return res.data!;
    },

    async getMe(token: string) {
        const res = await apiFetch<{ user: BackendUser }>('/auth/me', {}, token);
        return res.data!.user;
    },
};

export const usersApi = {
    async getAll(token: string, limit = 100) {
        const res = await apiFetch<{ users: BackendUser[] }>(`/users?limit=${limit}`, {}, token);
        return res.data?.users || [];
    },

    async create(
        token: string,
        payload: { email: string; password: string; firstName: string; lastName: string; phone?: string; role?: 'USER' | 'MANAGER' | 'OWNER' }
    ) {
        const res = await apiFetch<{ user: BackendUser }>('/users', {
            method: 'POST',
            body: JSON.stringify(payload),
        }, token);
        return res.data!.user;
    },

    async update(
        token: string,
        id: string,
        payload: { firstName?: string; lastName?: string; phone?: string; isActive?: boolean }
    ) {
        const res = await apiFetch<{ user: BackendUser }>(`/users/${id}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
        }, token);
        return res.data!.user;
    },

    async delete(token: string, id: string) {
        await apiFetch<unknown>(`/users/${id}`, { method: 'DELETE' }, token);
    },
};

export const chitsApi = {
    async getAll(token: string, limit = 100) {
        const res = await apiFetch<{ chits: BackendChit[] }>(`/chits?limit=${limit}`, {}, token);
        return res.data?.chits || [];
    },

    async getMyChits(token: string, limit = 100) {
        const res = await apiFetch<{ chits: BackendChit[] }>(`/chits/my-chits?limit=${limit}`, {}, token);
        return res.data?.chits || [];
    },

    async create(
        token: string,
        payload: {
            name: string;
            description?: string;
            totalAmount: number;
            memberCount: number;
            monthlyAmount: number;
            startDate: string;
            endDate: string;
        }
    ) {
        const res = await apiFetch<{ chit: BackendChit }>('/chits', {
            method: 'POST',
            body: JSON.stringify(payload),
        }, token);
        return res.data!.chit;
    },

    async update(
        token: string,
        id: string,
        payload: Partial<{
            name: string;
            description: string;
            totalAmount: number;
            memberCount: number;
            monthlyAmount: number;
        }>
    ) {
        const res = await apiFetch<{ chit: BackendChit }>(`/chits/${id}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
        }, token);
        return res.data!.chit;
    },

    async delete(token: string, id: string) {
        await apiFetch<unknown>(`/chits/${id}`, { method: 'DELETE' }, token);
    },

    async join(token: string, chitId: string) {
        const res = await apiFetch<unknown>('/chits/join', {
            method: 'POST',
            body: JSON.stringify({ chitId }),
        }, token);
        return res;
    },
};

export const loansApi = {
    async getAll(token: string, limit = 100) {
        const res = await apiFetch<{ loans: BackendLoan[] }>(`/loans?limit=${limit}`, {}, token);
        return res.data?.loans || [];
    },

    async getMyLoans(token: string, limit = 100) {
        const res = await apiFetch<{ loans: BackendLoan[] }>(`/loans/my-loans?limit=${limit}`, {}, token);
        return res.data?.loans || [];
    },

    async create(
        token: string,
        payload: { userId: string; amount: number; interestRate: number; termMonths: number }
    ) {
        const res = await apiFetch<{ loan: BackendLoan }>('/loans', {
            method: 'POST',
            body: JSON.stringify(payload),
        }, token);
        return res.data!.loan;
    },

    async approve(token: string, id: string) {
        const res = await apiFetch<{ loan: BackendLoan }>(`/loans/${id}/approve`, { method: 'POST' }, token);
        return res.data!.loan;
    },

    async reject(token: string, id: string) {
        const res = await apiFetch<{ loan: BackendLoan }>(`/loans/${id}/reject`, { method: 'POST' }, token);
        return res.data!.loan;
    },
};

export const auctionsApi = {
    async getAll(token: string, params?: { chitId?: string; status?: string }) {
        const qs = new URLSearchParams();
        if (params?.chitId) qs.set('chitId', params.chitId);
        if (params?.status) qs.set('status', params.status);
        const suffix = qs.toString() ? `?${qs.toString()}` : '';
        const res = await apiFetch<{ auctions: BackendAuction[] }>(`/auctions${suffix}`, {}, token);
        return res.data?.auctions || [];
    },

    async join(token: string, auctionId: string, roomCode: string) {
        const res = await apiFetch<{ auction: BackendAuction }>('/auctions/join', {
            method: 'POST',
            body: JSON.stringify({ auctionId, roomCode }),
        }, token);
        return res.data!.auction;
    },

    async placeBid(token: string, auctionId: string, amount: number, increment: number) {
        const res = await apiFetch<{ bid: BackendBid }>('/auctions/bid', {
            method: 'POST',
            body: JSON.stringify({ auctionId, amount, increment }),
        }, token);
        return res.data!.bid;
    },

    async start(token: string, id: string) {
        const res = await apiFetch<{ auction: BackendAuction }>(`/auctions/${id}/start`, { method: 'POST' }, token);
        return res.data!.auction;
    },

    async end(token: string, id: string) {
        const res = await apiFetch<{ auction: BackendAuction }>(`/auctions/${id}/end`, { method: 'POST' }, token);
        return res.data!.auction;
    },
};
