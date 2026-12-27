import React, { useMemo } from 'react';
import {
    AreaChart,
    Area,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
    ResponsiveContainer,
} from 'recharts';
import { COLORS } from '@/shared/utils/colors';
import { calculateBMI } from '@/shared/utils/animalMetrics';

interface ControlData {
    checkup_date: string;
    weight?: number;
    height?: number;
}

interface AnimalMetricsChartsProps {
    controls: ControlData[];
}

interface MetricPoint {
    label: string;
    weight: number | null;
    height: number | null;
    bmi: number | null;
}

interface MetricAreaChartProps {
    data: MetricPoint[];
    dataKey: 'weight' | 'height' | 'bmi';
    label: string;
    color: string;
    title: string;
    heightClass: string;
}

const MetricAreaChart: React.FC<MetricAreaChartProps> = ({
    data,
    dataKey,
    label,
    color,
    title,
    heightClass,
}) => (
    <div className={heightClass} role="img" aria-label={title}>
        <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="rgba(0,0,0,0.05)" vertical={false} />
                <XAxis
                    dataKey="label"
                    tick={{ fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                />
                <YAxis
                    tick={{ fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                    domain={['auto', 'auto']}
                    width={36}
                />
                <Tooltip />
                <Legend
                    verticalAlign="top"
                    iconType="circle"
                    iconSize={8}
                    wrapperStyle={{ fontSize: 10, paddingBottom: 4 }}
                />
                <Area
                    type="monotone"
                    dataKey={dataKey}
                    name={label}
                    stroke={color}
                    fill={color}
                    fillOpacity={0.2}
                    strokeWidth={2}
                    connectNulls
                    dot={{ r: 2.5, fill: color }}
                    activeDot={{ r: 4 }}
                />
            </AreaChart>
        </ResponsiveContainer>
    </div>
);

export const AnimalMetricsCharts: React.FC<AnimalMetricsChartsProps> = ({ controls }) => {
    const chartData = useMemo<MetricPoint[]>(() => {
        const sortedControls = [...controls].sort(
            (a, b) => new Date(a.checkup_date).getTime() - new Date(b.checkup_date).getTime()
        );

        return sortedControls.map((c) => {
            const d = new Date(c.checkup_date);
            return {
                label: d.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' }),
                weight: c.weight || null,
                height: c.height || null,
                bmi: calculateBMI(c.weight, c.height),
            };
        });
    }, [controls]);

    if (controls.length === 0) {
        return (
            <div className="flex items-center justify-center h-32 text-muted-foreground italic text-sm">
                No hay datos de controles para generar gráficos.
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <MetricAreaChart
                data={chartData}
                dataKey="weight"
                label="Peso (kg)"
                color={COLORS.charts.primary}
                title="Evolución del Peso"
                heightClass="h-48"
            />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <MetricAreaChart
                    data={chartData}
                    dataKey="height"
                    label="Altura (m)"
                    color={COLORS.charts.secondary}
                    title="Evolución de la Altura"
                    heightClass="h-40"
                />
                <MetricAreaChart
                    data={chartData}
                    dataKey="bmi"
                    label="IMC"
                    color={COLORS.charts.success}
                    title="Evolución del IMC"
                    heightClass="h-40"
                />
            </div>
        </div>
    );
};
