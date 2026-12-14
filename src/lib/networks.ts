export const networks = {
  youtube: "YouTube",
  facebook: "Facebook Page",
  instagram: "Instagram Professional",
  twitter: "X",
};
export type Account = {
  id: string;
  platform: keyof typeof networks;
  username: string;
};
export const uploadLimit = 75 * 1024 * 1024;
