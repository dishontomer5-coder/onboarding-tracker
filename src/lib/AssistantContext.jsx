import { createContext, useContext } from "react";

// Lets any page open the assistant panel with a question already sent. Provided by the app shell.
export const AssistantContext = createContext({ ask: () => {} });

export const useAssistant = () => useContext(AssistantContext);