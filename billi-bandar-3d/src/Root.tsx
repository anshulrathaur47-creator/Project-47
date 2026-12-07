import { Composition } from "remotion";
import { BilliBandar, DURATION } from "./BilliBandar";
export const RemotionRoot: React.FC = () => <Composition id="BilliBandar" component={BilliBandar} durationInFrames={DURATION} fps={30} width={1080} height={1920} />;
