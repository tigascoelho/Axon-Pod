import React, { useEffect, useState } from 'react';
import { api } from '../services/dataSource';

export default function PodSelector({ open, onClose, onConnect }) {
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!open) return;

    const unsubscribe = api.pod.onConnection((connection) => {
      if (connection.state === 'connected') {
        setConnecting(false);
        onConnect?.();
        onClose?.();
      }

      if (connection.state === 'error' || connection.state === 'disconnected') {
        setConnecting(false);
      }
    });

    return unsubscribe;
  }, [open, onClose, onConnect]);

  if (!open) return null;

  const handleConnect = async () => {
    setConnecting(true);
    setError(null);

    try {
      await api.pod.connect();
    } catch (e) {
      setError('Failed to connect via Web Bluetooth. Keep the pod nearby and try again.');
      setConnecting(false);
    } finally {
      setConnecting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/40">
      <div className="bg-bg w-[92%] max-w-md rounded-lg p-4 border border-border">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-bold">Find and connect to Pod</h3>
          <button onClick={onClose} className="text-sm opacity-60">Close</button>
        </div>

        <div className="mb-3">
          <p className="text-[12px] text-text-muted">Connect directly using Web Bluetooth.</p>
        </div>

        {error && (
          <div className="mb-3 text-sm text-danger">{error}</div>
        )}

        <div className="flex justify-end gap-2">
          <button onClick={onClose} className="btn-secondary py-2">Cancel</button>
          <button onClick={handleConnect} className="btn-primary py-2" disabled={connecting}>
            {connecting ? 'Connecting...' : 'Connect Pod'}
          </button>
        </div>
      </div>
    </div>
  );
}
