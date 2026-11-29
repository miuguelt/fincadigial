import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/card";

interface Feature {
  title: string;
  icon: React.ElementType;
  description: string;
}

interface FeatureCardProps {
  feature: Feature;
}

const FeatureCard: React.FC<FeatureCardProps> = ({ feature }) => (
  <Card className="flex flex-col w-full h-full border border-border/70 shadow-sm hover:shadow-md transition-shadow">
    <CardHeader>
      <CardTitle className="flex items-start gap-2.5 text-lg sm:text-xl">
        <feature.icon className="mt-0.5 h-6 w-6 shrink-0 text-success-700 dark:text-success-300" />
        <span>{feature.title}</span>
      </CardTitle>
    </CardHeader>
    <CardContent className="flex-grow text-start text-muted-foreground leading-relaxed">
      <p>{feature.description}</p>
    </CardContent>
  </Card>
);

export default FeatureCard;
