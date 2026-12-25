import { useQuery } from "@tanstack/react-query";
import { api } from "../services/api.ts";

/** The signed-in account. */
export const useMe = () => useQuery({ queryKey: ["me"], queryFn: api.me });
