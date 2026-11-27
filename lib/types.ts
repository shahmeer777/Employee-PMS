// Modules receive only records and fields authorized by the data API.
export type Row = { id: string; [key: string]: any };
export type Data = Record<string, Row[]>;
export type User = { id: string; name: string; role: string; employeeId: string };
