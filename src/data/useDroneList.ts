import { useEffect, useState } from 'react';

import { getDroneList, refreshDroneList, type DroneList } from './droneList';

// Shows the list on the phone first, then a newer one if the weekly check finds it.
export function useDroneList(): DroneList | null {
  const [list, setList] = useState<DroneList | null>(null);
  useEffect(() => {
    let isActive = true;
    const show = async () => {
      const current = await getDroneList();
      if (isActive) setList(current);
    };
    void show().then(() => refreshDroneList()).then(show);
    return () => { isActive = false; };
  }, []);
  return list;
}
