import { useEffect, useState } from 'react';
import { API_BASE_URL } from '../constants/config';

export const useReportUpdates = (reportId?: string | null) => {
    const [reportStatus, setReportStatus] = useState<any>(null);
    const [isConnected, setIsConnected] = useState(true);

    useEffect(() => {
        if (!reportId) return;

        const controller = new AbortController();
        const { signal } = controller;

        const checkStatus = async () => {
            try {
                const response = await fetch(`${API_BASE_URL}/api/reports/${reportId}`, { signal });
                if (response.ok) {
                    const data = await response.json();
                    setReportStatus(data);
                    setIsConnected(true);
                } else {
                    setIsConnected(false);
                }
            } catch (e: any) {
                if (e.name !== 'AbortError') {
                    console.log("Polling error:", e);
                    setIsConnected(false);
                }
            }
        };

        checkStatus();
        const interval = setInterval(checkStatus, 3000);

        return () => {
            clearInterval(interval);
            controller.abort();
        };
    }, [reportId]);

    return { reportStatus, isConnected };
};