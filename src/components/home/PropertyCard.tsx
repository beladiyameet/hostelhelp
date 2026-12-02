import Image from "next/image";
import {
  BedDouble,
  CalendarClock,
  Landmark,
  MapPin,
  MessageSquare,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { formatInr } from "@/lib/utils";
import type { DemoProperty } from "@/types/accommodation";

interface PropertyCardProps {
  property: DemoProperty;
  onInspectDemo: (property: DemoProperty) => void;
}

/**
 * Displays a clearly-labeled demo accommodation card with room photography,
 * rent & deposit details, sharing type, landmark proximity, and facilities.
 */
export function PropertyCard({ property, onInspectDemo }: PropertyCardProps) {
  return (
    <Card className="group flex h-full flex-col overflow-hidden transition-all hover:-translate-y-0.5 hover:shadow-md">
      {/* Large property photograph */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-muted">
        <Image
          src={property.imageSrc}
          alt={property.imageAlt}
          fill
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <Badge variant="demo">Sample Demo</Badge>
          <Badge variant="primary">{property.categoryLabel}</Badge>
        </div>
        <span className="absolute bottom-3 right-3 rounded-lg bg-black/70 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-xs">
          {property.genderPreference}
        </span>
      </div>

      {/* Main details */}
      <CardContent className="flex flex-1 flex-col p-5">
        <div>
          <h3 className="text-lg font-bold leading-snug text-foreground">
            {property.title}
          </h3>
          <p className="mt-1 flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
            <MapPin
              className="h-3.5 w-3.5 shrink-0 text-primary"
              aria-hidden="true"
            />
            <span>
              {property.locality}, {property.cityName}
            </span>
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
            <Landmark
              className="h-3.5 w-3.5 shrink-0 text-amber-600"
              aria-hidden="true"
            />
            <span>{property.nearbyLandmark}</span>
          </p>
        </div>

        {/* Monthly rent, deposit & room-sharing type */}
        <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-secondary/65 px-3.5 py-2.5">
          <div>
            <div>
              <span className="font-mono text-xl font-bold text-foreground">
                {formatInr(property.monthlyRentInr)}
              </span>
              <span className="text-xs text-muted-foreground"> / month</span>
            </div>
            <p className="text-[11px] font-medium text-muted-foreground">
              Deposit: {formatInr(property.securityDepositInr)}
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-lg bg-card px-2.5 py-1.5 text-xs font-semibold text-secondary-foreground shadow-2xs">
            <BedDouble className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>{property.roomType}</span>
          </div>
        </div>

        {/* Facilities pills */}
        <div className="mt-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Facilities
          </p>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {property.facilities.map((facility) => (
              <li
                key={facility}
                className="rounded-md border border-border bg-muted/50 px-2 py-0.5 text-xs font-medium text-foreground"
              >
                {facility}
              </li>
            ))}
          </ul>
        </div>

        {/* Honest demo status */}
        <div className="mt-auto flex items-center gap-1.5 pt-4 text-xs text-muted-foreground">
          <CalendarClock
            className="h-3.5 w-3.5 shrink-0 text-amber-600"
            aria-hidden="true"
          />
          <span>{property.availabilityLabel}</span>
        </div>
      </CardContent>

      <CardFooter className="border-t border-border/70 p-4 pt-3.5">
        <Button
          type="button"
          variant="outline"
          className="w-full"
          onClick={() => onInspectDemo(property)}
        >
          <MessageSquare className="h-4 w-4 text-primary" aria-hidden="true" />
          <span>View Sample Details</span>
        </Button>
      </CardFooter>
    </Card>
  );
}
