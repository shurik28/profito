import { useCountUp } from "@/hooks/use-count-up";
import { Money } from "./Money";

/** Money that counts up from 0 on first render and between value changes. */
export function AnimatedMoney({
  value,
  ...rest
}: { value: number } & Omit<React.ComponentProps<typeof Money>, "value">) {
  const animated = useCountUp(value);
  return <Money value={animated} {...rest} />;
}
