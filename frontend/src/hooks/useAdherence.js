import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ADHERENCE_STORAGE_KEY,
  applyServerState,
  loadAdherenceState,
  markTaskCompleted,
  markTaskCompletedByKey,
  updateProfile,
  addCustomRoutine,
  removeCustomRoutine,
} from '../adherence/adherenceStore.js';
import {
  fetchAdherenceState,
  postAdherenceComplete,
  putAdherenceProfile,
} from '../api/adherenceApi.js';
import { isAdherenceApiEnabled } from '../api/config.js';
import { dateKeyLocal } from '../adherence/timeUtils.js';

export function useAdherence() {
  const [version, setVersion] = useState(0);
  const [hydration, setHydration] = useState(() =>
    isAdherenceApiEnabled()
      ? { phase: 'loading', error: null }
      : { phase: 'done', error: null },
  );

  const state = useMemo(() => loadAdherenceState(), [version]);

  const refresh = useCallback(() => {
    setVersion((v) => v + 1);
  }, []);

  const refetchFromServer = useCallback(async () => {
    if (!isAdherenceApiEnabled()) {
      setHydration({ phase: 'done', error: null });
      return null;
    }
    setHydration({ phase: 'loading', error: null });
    try {
      const data = await fetchAdherenceState();
      if (data) {
        applyServerState(data);
        refresh();
        setHydration({ phase: 'done', error: null });
        return data;
      }
      setHydration({ phase: 'done', error: 'Server returned an empty response.' });
      return null;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Could not load data from the server.';
      setHydration({ phase: 'done', error: message });
      return null;
    }
  }, [refresh]);

  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === ADHERENCE_STORAGE_KEY || e.key === null) refresh();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [refresh]);

  useEffect(() => {
    const id = window.setInterval(() => refresh(), 60_000);
    return () => window.clearInterval(id);
  }, [refresh]);

  // Pull patient profile + completions from the API once on mount (FastAPI + DB).
  useEffect(() => {
    if (!isAdherenceApiEnabled()) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const data = await fetchAdherenceState();
        if (cancelled) return;
        if (data) {
          applyServerState(data);
          refresh();
          setHydration({ phase: 'done', error: null });
        } else {
          setHydration({ phase: 'done', error: null });
        }
      } catch (err) {
        if (cancelled) return;
        const message =
          err instanceof Error ? err.message : 'Could not load data from the server.';
        setHydration({ phase: 'done', error: message });
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional: sync once per page load
  }, []);

  const completeTask = useCallback(
    (disease, index, opts) => {
      const taskKey = opts?.taskKey ?? `${disease}-${index}`;
      if (opts?.taskKey) {
        markTaskCompletedByKey(taskKey);
      } else {
        markTaskCompleted(disease, index);
      }
      refresh();
      if (!isAdherenceApiEnabled()) return;
      const date_key = dateKeyLocal();
      postAdherenceComplete({
        disease,
        index: index ?? 0,
        date_key,
        task_key: opts?.taskKey,
        ...(opts?.adherencePayload || {}),
      })
        .then((data) => {
          if (data) applyServerState(data);
          refresh();
        })
        .catch(() => {
          /* local log already saved */
        });
    },
    [refresh],
  );

  const addRoutine = useCallback(
    (disease, payload) => {
      addCustomRoutine(disease, payload);
      refresh();
    },
    [refresh],
  );

  const removeRoutine = useCallback(
    (disease, id) => {
      removeCustomRoutine(disease, id);
      refresh();
    },
    [refresh],
  );

  const setProfile = useCallback(
    (partial) => {
      updateProfile(partial);
      refresh();
      if (!isAdherenceApiEnabled()) return;
      putAdherenceProfile(partial)
        .then((data) => {
          if (data) applyServerState(data);
          refresh();
        })
        .catch(() => {});
    },
    [refresh],
  );

  return { state, refresh, completeTask, setProfile, hydration, refetchFromServer, addRoutine, removeRoutine };
}
