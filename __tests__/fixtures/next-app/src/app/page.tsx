import Avatar from "@/components/Avatar";
import Card from "@/components/Card";

import { useSave } from "@/hooks/useSave";

import { save } from "@/actions/save.action";

import { format } from "@/helpers/format.helper";

const Page = (): string =>
  `${Avatar()}${Card()}${String(save)}${useSave()}${format()}`;

export default Page;
