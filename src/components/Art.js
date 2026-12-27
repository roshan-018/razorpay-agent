import * as icons from "lucide-react";
const shapes = {
  Drill: icons.Drill,
  Disc3: icons.Disc3,
  SawBlade: icons.SquareDashed,
  Hammer: icons.Hammer,
  Scissors: icons.Scissors,
  Wrench: icons.Wrench,
  Glasses: icons.Glasses,
  Hand: icons.Hand,
  HardHat: icons.HardHat,
  Headphones: icons.Headphones,
  Ruler: icons.Ruler,
  ScanLine: icons.ScanLine,
  Plug: icons.Plug,
  Cable: icons.Cable,
  Flashlight: icons.Flashlight,
};
export default function Art({ p }) {
  const Icon = shapes[p.icon] || icons.Wrench;
  const orange = "#ff802f",
    dark = "#243142",
    silver = "#bbc5cc";
  return (
    <svg
      className="art"
      role="img"
      aria-label={p.name}
      viewBox="0 0 180 130"
      stroke="#192534"
      strokeWidth="2.5"
      strokeLinejoin="round"
      fill={orange}
    >
      <ellipse
        cx="90"
        cy="116"
        rx="57"
        ry="5"
        stroke="none"
        fill="#182633"
        opacity=".09"
      />
      {p.icon === "SawBlade" ? (
        <g>
          <path d="M47 92V38Q47 17 67 17H116Q132 17 132 34V78L114 92Z" />
          <rect x="63" y="29" width="54" height="18" rx="8" fill="#f4f6f7" />
          <path d="M76 57H133V79H76Z" fill={dark} />
          <path d="M39 91H146V98H39Z" fill={silver} />
          <path d="M55 98V117L62 109V98" fill={silver} />
        </g>
      ) : p.id === "prod_006" ? (
        <g transform="rotate(-22 90 65)">
          <rect x="84" y="44" width="78" height="34" rx="12" />
          <path d="M103 44V78H62V44Z" fill={silver} />
          <circle cx="54" cy="63" r="35" fill={dark} />
          <circle cx="54" cy="63" r="25" fill={silver} />
          <circle cx="54" cy="63" r="9" />
          <path d="M115 52V69M122 52V69M129 52V69" />
        </g>
      ) : p.id === "prod_011" ? (
        <g transform="rotate(25 90 65)">
          {[0, 1, 2, 3].map((i) => (
            <g key={i} transform={"translate(" + (48 + i * 24) + " 10)"}>
              <rect y="8" width="8" height="66" fill={silver} />
              <rect
                x="-5"
                y="55"
                width="18"
                height="47"
                rx="7"
                fill={i % 2 ? orange : dark}
              />
            </g>
          ))}
        </g>
      ) : p.id === "prod_017" ? (
        <g>
          <rect x="44" y="23" width="83" height="80" rx="28" />
          <circle cx="85" cy="64" r="26" fill={dark} />
          <circle cx="85" cy="64" r="15" fill={silver} />
          <path d="M80 93H154V106H80Z" fill="#ffd16d" />
          <path d="M154 89V112M95 93V101M115 93V101M135 93V101" />
        </g>
      ) : p.id === "prod_028" ? (
        <g>
          {[44, 33, 22, 11].map((r) => (
            <circle
              key={r}
              cx="90"
              cy="65"
              r={r}
              fill={r % 2 ? dark : orange}
            />
          ))}
        </g>
      ) : p.category === "Drilling Accessories" ? (
        <g transform="rotate(30 90 65)">
          {[0, 1, 2, 3, 4].map((i) => (
            <g
              key={i}
              transform={"translate(" + (52 + i * 17) + " " + (5 + i * 4) + ")"}
            >
              <path
                d="M0 100V12L5 5L10 12V100Z"
                fill={i % 2 ? orange : silver}
              />
              {[15, 25, 35, 45, 55, 65].map((y) => (
                <path key={y} d={"M0 " + y + "l10 6"} />
              ))}
            </g>
          ))}
        </g>
      ) : p.icon === "Drill" ? (
        <g
          transform={
            p.id === "prod_005"
              ? "translate(175 0) scale(-1 1)"
              : "rotate(-9 90 65)"
          }
        >
          <path d="M94 45L85 95L109 100L119 46" fill={dark} />
          <path d="M79 89H118L127 102V110H71V99Z" />
          <path d="M72 102H126V110H72Z" fill={dark} />
          <path d="M81 48V67H94V50" fill={dark} />
          <path d="M12 36H54V42H12L5 39Z" fill={silver} />
          <path d="M37 29L59 23V56L37 49Z" fill={dark} />
          <path d="M54 21H76V58H54Z" fill={silver} />
          <path d="M72 17H133Q150 17 150 34V46Q150 59 134 59H115L105 88H93L99 58H72Z" />
          <path
            d="M74 22H133Q142 22 144 30"
            stroke="#ffc282"
            fill="none"
            strokeWidth="5"
          />
          <path d="M77 32H116L110 45H77Z" fill={dark} />
          <path d="M84 38H101" stroke="white" />
          <path d="M125 34H141M125 40H141M125 46H141M61 26V53M67 26V53" />
          {p.id === "prod_005" && <path d="M59 56H74V98H59Z" fill={dark} />}
        </g>
      ) : p.icon === "Hammer" ? (
        <g transform="rotate(35 90 65)">
          <rect x="80" y="30" width="20" height="90" rx="6" />
          <path d="M80 79H100V116H80Z" fill={dark} />
          <path
            d="M46 14H62V20H81Q127 12 140 41L103 36L99 44H78V36H62V42H46Z"
            fill={silver}
          />
        </g>
      ) : p.icon === "HardHat" ? (
        <>
          <path d="M32 84Q32 25 90 25Q144 25 144 83L162 91V98H23V87Z" />
          <path d="M72 74L79 20H100L108 74M34 83H144" fill="#ffac4b" />
          <path
            d="M49 68Q51 50 65 44"
            stroke="#ffddab"
            strokeWidth="7"
            fill="none"
          />
        </>
      ) : (
        <g transform="translate(37 10) rotate(-12 53 53)">
          <Icon size={106} strokeWidth={1.2} fill={orange} color={dark} />
        </g>
      )}
    </svg>
  );
}
