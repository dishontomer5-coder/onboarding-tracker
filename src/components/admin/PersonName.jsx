import usePeopleNames from "@/hooks/usePeopleNames";

// Shows a person's name for an email kept in a log row.
export default function PersonName({ email }) {
  const { nameOf } = usePeopleNames();
  return nameOf(email);
}