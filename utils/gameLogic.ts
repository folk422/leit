import { Entity, Point } from '../types';

export const checkCollision = (a: Entity, b: Entity, hitBoxScaleA = 1, hitBoxScaleB = 1): boolean => {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const distance = Math.sqrt(dx * dx + dy * dy);
  
  // Simple circle collision
  const radiusA = (Math.min(a.width, a.height) / 2) * hitBoxScaleA;
  const radiusB = (Math.min(b.width, b.height) / 2) * hitBoxScaleB;
  
  return distance < radiusA + radiusB;
};

export const randomRange = (min: number, max: number): number => {
  return Math.random() * (max - min) + min;
};

export const generateId = (): string => {
  return Math.random().toString(36).substr(2, 9);
};