import { isDemoMode } from '../demoMode.js';

export const diseaseLabels = {
  Diabetes: 'Diabetes',
  BP: 'Blood Pressure',
  Asthma: 'Asthma',
};

/** Default: no prefilled tasks (production). */
const productionRoutineData = {
  Diabetes: {
    icon: '💉',
    routines: [],
  },
  BP: {
    icon: '❤️',
    routines: [],
  },
  Asthma: {
    icon: '🫁',
    routines: [],
  },
};

/** Optional sample schedule when `VITE_DEMO=true` — illustrative only, not medical advice. */
const demoRoutineData = {
  Diabetes: {
    icon: '💉',
    routines: [
      { task: 'Morning glucose check', time: '7:30 AM' },
      { task: 'Breakfast medication', time: '8:00 AM' },
      { task: 'Evening medication', time: '8:00 PM' },
    ],
  },
  BP: {
    icon: '❤️',
    routines: [
      { task: 'Morning blood pressure reading', time: '8:00 AM' },
      { task: 'Evening blood pressure reading', time: '8:00 PM' },
    ],
  },
  Asthma: {
    icon: '🫁',
    routines: [
      { task: 'Preventer inhaler', time: '8:00 AM' },
      { task: 'Reliever if needed', time: '2:00 PM' },
      { task: 'Evening preventer', time: '9:00 PM' },
    ],
  },
};

export const routineData = isDemoMode() ? demoRoutineData : productionRoutineData;
