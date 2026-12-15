// Breaks a rule on purpose: a component reaches a service. The stylesheet is left out.
import { user } from "@/services/user.service";

import "./index.module.scss";

const Card = (): string => user();

export default Card;
