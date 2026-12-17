import { useEffect, useState } from 'react';
import { getBookingRepository } from '../services/repositoryFactory';
import type { BookingStoreState } from '../types/booking';

export function useBookingStore() {
  const repository = getBookingRepository();
  const [state, setState] = useState<BookingStoreState>(() => repository.getStateSnapshot());

  useEffect(() => {
    const unsubscribe = repository.subscribeState(setState);
    return unsubscribe;
  }, [repository]);

  return {
    state,
    repository,
  };
}
