import {
  createContext,
  useContext,
  useState,
  type ComponentRef,
  type RefObject,
} from 'react';
import { StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Defs, LinearGradient as SvgGradient, Rect, Stop } from 'react-native-svg';
import { Gradients } from '../../constants/theme';

/** The view behind the glass. Android can only blur a view it is pointed at. */
export const GlassBackdrop = createContext<RefObject<ComponentRef<typeof View> | null> | null>(null);

const SHADOW: Record<Tone, string> = {
  clear: 'inset 0 0 14px rgba(255,255,255,0.20), 0 8px 22px rgba(20,8,0,0.20)',
  dark: 'inset 0 0 14px rgba(255,255,255,0.14), 0 8px 22px rgba(20,8,0,0.22)',
  light: '0 6px 20px rgba(7,38,47,0.12)',
  gold: 'inset 0 0 12px rgba(255,255,255,0.45), 0 8px 20px rgba(120,55,0,0.30)',
};

type Tone = 'clear' | 'dark' | 'light' | 'gold';

interface GlassProps extends ViewProps {
  tone?: Tone;
  radius: number;
  /** Real blur of the backdrop. Costly, so only for a few large or key pieces. */
  blur?: boolean;
  style?: StyleProp<ViewStyle>;
}

export const Glass = ({ tone = 'clear', radius, blur = false, style, children, ...props }: GlassProps) => {
  const backdrop = useContext(GlassBackdrop);
  return (
    <View {...props} style={[{ borderRadius: radius, boxShadow: SHADOW[tone] }, style]}>
      <GlassFill tone={tone} radius={radius} backdrop={blur ? backdrop : null} />
      {children}
    </View>
  );
};

/** Only the material: tint, blur and bright rim. Lies under the content of any rounded view. */
export const GlassFill = ({
  tone,
  radius,
  backdrop = null,
}: {
  tone: Tone;
  radius: number;
  backdrop?: RefObject<ComponentRef<typeof View> | null> | null;
}) => (
  <View style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden', pointerEvents: 'none' }]}>
    {backdrop && (
      <BlurView
        blurTarget={backdrop}
        blurMethod="dimezisBlurViewSdk31Plus"
        intensity={28}
        tint={tone === 'light' ? 'light' : 'dark'}
        style={StyleSheet.absoluteFill}
      />
    )}
    <LinearGradient
      colors={Gradients[tone]}
      locations={[0, 0.5, 1]}
      start={{ x: 0.5, y: 0 }}
      end={{ x: 0.5, y: 1 }}
      style={StyleSheet.absoluteFill}
    />
    <Rim radius={radius} soft={tone === 'light'} />
  </View>
);

/** Light catches the top left and bottom right edges of real glass. */
const Rim = ({ radius, soft }: { radius: number; soft: boolean }) => {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const { width, height } = size;
  return (
    <View style={StyleSheet.absoluteFill} onLayout={(e) => setSize(e.nativeEvent.layout)}>
      {width > 2 && height > 2 && (
        <Svg width={width} height={height}>
          <Defs>
            <SvgGradient id="rim" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.95} />
              <Stop offset="0.35" stopColor="#FFFFFF" stopOpacity={soft ? 0.7 : 0.28} />
              <Stop offset="0.65" stopColor="#FFFFFF" stopOpacity={soft ? 0.7 : 0.18} />
              <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0.85} />
            </SvgGradient>
          </Defs>
          <Rect
            x={0.7}
            y={0.7}
            width={width - 1.4}
            height={height - 1.4}
            rx={Math.min(radius, width / 2, height / 2) - 0.7}
            fill="none"
            stroke="url(#rim)"
            strokeWidth={1.3}
          />
        </Svg>
      )}
    </View>
  );
};
