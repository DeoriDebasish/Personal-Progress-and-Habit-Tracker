/**
 * True in the version on the internet, which opens with a password on every
 * device. It is made with `vite build --mode online`. The other version only
 * runs on this computer.
 */
export const isOnline = import.meta.env.MODE === 'online';
