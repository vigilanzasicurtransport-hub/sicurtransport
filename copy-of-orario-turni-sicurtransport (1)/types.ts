
export interface Shift {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  label: string; // Tipo di servizio
  operatorName?: string;
}

export interface CalculationResult {
  totalMinutes: number;
  totalHours: number;
  formattedTime: string;
}
