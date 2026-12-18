// Context API in React provides a way to share data globally across components without prop drilling.
// It allows creating a lightweight global state accessible by any component.

import { useState, useEffect, useCallback, type ReactNode } from "react";
import { AuthContext, type User } from "../auth/AuthContext";
import { fetchCurrentUser } from "../../services/UserService";
import { useNavigate } from "react-router-dom";

// This is to show who is allowed inside the Provider
interface AuthProviderProps {
  children: ReactNode;
}

// children is a prop here.
// The prop coming into this function must follow AuthProviderProps.
export const AuthProvider = ({ children }: AuthProviderProps) => {
  // user is initially null
  // user → actual current value
  // setUser  → function to change it
  // useState → gives us a place to store user
  // fetchCurrentUser() → gets user from backend
  // setUser(user) → puts backend result into that state
  const [user, setUser] = useState<User | null>(null);
  // loading is initially true.
  const [loading, setLoading] = useState<boolean>(true);

  const refreshUser = useCallback(async () => {
    const token = localStorage.getItem("access_token");

    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }

    setLoading(true);

    try {
      const currentUser = await fetchCurrentUser();
      setUser(currentUser);
    } catch (error) {
      setUser(null);
      throw error;
    } finally {
      setLoading(false);
    }
  }, []);

  const navigate = useNavigate();

  /*
- removeItem() deletes the token.
- setUser(null) clears the authenticated user.
- setLoading(false) ensures the application isn't stuck loading.
- navigate() redirects to the login page.
- replace: true prevents the user from returning to the protected page using the browser's Back button.
*/
  const logout = useCallback(() => {
    localStorage.removeItem("access_token");
    setUser(null);
    setLoading(false);
    navigate("/", { replace: true });
  }, [navigate]);

  // this is used how we should load the current user.
  useEffect(() => {
    // this is the function which will run when the page loads to get the user.
    const loadCurrentUser = async () => {
      //     console.log("Inside loadCurrentUser");
      const token = localStorage.getItem("access_token");
      // Before calling /user/me, check whether we even have a token.
      // We don't call /user/me because there's no token to authenticate the request.
      if (!token) {
        setLoading(false);

        return;
      }

      try {
        // console.log("Before fetchCurrentUser");

        const user = await fetchCurrentUser();
        // console.error("After fetched user");

        // console.log("Fetched user:", user);
        setUser(user);
      } catch (error) {
        console.error("Failed to fetch current user", error);

        // console.error("Failed to fetch current user", error);
      } finally {
        setLoading(false);
      }
    };

    loadCurrentUser();
    // [] - Run this effect when AuthProvider mounts.
  }, [refreshUser]);

  useEffect(() => {
    const handleLogout = () => {
      logout();
    };

    window.addEventListener("auth:logout", handleLogout);

    return () => {
      window.removeEventListener("auth:logout", handleLogout);
    };
  }, [logout]);

  return (
    // Every component inside me can access user and loading.
    <AuthContext.Provider value={{ user, loading, refreshUser,logout }}>
      {children}
    </AuthContext.Provider>
  );
};
