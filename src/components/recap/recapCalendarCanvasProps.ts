import { IRecapMotion } from "../../models/recap/recapMotion";
import { IRecapCalendarLayout } from "../../models/recap/recapCalendarLayout";

export interface IRecapCalendarCanvasProps {
  layout: IRecapCalendarLayout;
  motion: IRecapMotion;
  width: number;
  height: number;
  originX: number;
  originY: number;
}
