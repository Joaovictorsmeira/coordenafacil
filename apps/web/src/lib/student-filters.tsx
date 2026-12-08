import { type StudentListFilters, studentListFiltersSchema } from "@coordenafacil/shared";
import {
  createContext,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
  useContext,
  useMemo,
  useState,
} from "react";

type StudentFiltersContext = {
  filters: StudentListFilters;
  setFilters: Dispatch<SetStateAction<StudentListFilters>>;
};
const Context = createContext<StudentFiltersContext | null>(null);
export function StudentFiltersProvider({ children }: { children: ReactNode }) {
  const [filters, setFilters] = useState(() => studentListFiltersSchema.parse({}));
  const value = useMemo(() => ({ filters, setFilters }), [filters]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useStudentFilters() {
  const context = useContext(Context);
  if (!context) throw new Error("Student filters provider required");
  return context;
}
