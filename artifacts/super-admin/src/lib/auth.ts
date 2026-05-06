import { setAuthTokenGetter } from "@workspace/api-client-react";

export const getToken = () => localStorage.getItem("super_admin_token");

export const setToken = (token: string) => {
  localStorage.setItem("super_admin_token", token);
};

export const clearToken = () => {
  localStorage.removeItem("super_admin_token");
};

// Register the getter with the API client so it attaches to all requests
setAuthTokenGetter(getToken);
