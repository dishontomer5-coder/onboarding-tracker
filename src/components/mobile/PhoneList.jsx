import usePhonePreview from '@/hooks/usePhonePreview';

export default function PhoneList({ items, children }) {
  const {visible, more} = usePhonePreview(items);
  return <>{children(visible)}{more}</>;
}