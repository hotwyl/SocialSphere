import { createContext, useContext } from 'react';
import type { ReactionType } from '../../../domain/types';

type ReactFn = (postId: string, type: ReactionType) => void;

export const ReactionsContext = createContext<ReactFn | null>(null);
export const useReact = () => useContext(ReactionsContext);