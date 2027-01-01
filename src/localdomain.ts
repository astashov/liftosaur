import domains from "../localdomain";

export const localdomain: string = domains.main;
export const localapidomain: string = domains.api;
export const localport: number = domains.port || 8080;
export const localapiport: number = domains.apiPort || 3000;
export const localmetroport: number = domains.metroPort || 8081;

const secrets: { main: string; rollbarClientToken?: string } = domains;
export const localRollbarClientToken: string = secrets.rollbarClientToken || "";
