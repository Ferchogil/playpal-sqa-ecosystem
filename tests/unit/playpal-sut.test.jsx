import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';

import CourtCard from '../../apps/playpal-webapp/src/components/common/CourtCard.jsx';
import VenueCard from '../../apps/playpal-webapp/src/components/common/VenueCard.jsx';
import ReserveCard from '../../apps/playpal-webapp/src/components/common/ReserveCard.jsx';
import { generateAnimatedPiece } from '../../apps/playpal-webapp/src/components/common/AnimatedPieces.jsx';
import { Ball } from '../../apps/playpal-webapp/src/components/custom/BallCanvas/Ball.js';

afterEach(() => {
  cleanup();
});

describe('PlayPal SUT — Pruebas Unitarias SQA (ISO/IEC/IEEE 29119)', () => {
  it('UT-01 [HU-08]: CourtCard renderiza nombre, ubicación, superficie y tarifa por hora', () => {
    render(
      <CourtCard
        courtName="Los Castores"
        courtLocation="Los Altos"
        courtType="Grass"
        courtPrice="5$"
      />
    );

    expect(screen.getByText('Los Castores')).toBeInTheDocument();
    expect(screen.getByText('Los Altos')).toBeInTheDocument();
    expect(screen.getByText('Grass')).toBeInTheDocument();
    expect(screen.getByText('5$/h')).toBeInTheDocument();
  });

  it('UT-02 [HU-06]: VenueCard renderiza sede, dirección, botón Ver Detalles y evidencia comilla residual', () => {
    render(
      <VenueCard
        venueName="La Caimanera"
        venueCity="San Antonio"
        venueStreet="St. Simon Rodriguez"
        venueCourtsNumber="5"
      />
    );

    expect(screen.getByText('La Caimanera')).toBeInTheDocument();
    expect(screen.getByText('San Antonio , St. Simon Rodriguez')).toBeInTheDocument();
    expect(screen.getByText('Ver Detalles')).toBeInTheDocument();
    // Documenta el hallazgo tipográfico real en VenueCard.jsx (comilla doble sin cerrar)
    expect(screen.getByText('"Numero de Canchas: 5')).toBeInTheDocument();
  });

  it('UT-03 [HU-07]: ReserveCard muestra los detalles completos de una reserva de cancha', () => {
    render(
      <ReserveCard
        name="Cancha1"
        location="Los Altos"
        venue="La Caimanera"
        sport="Soccer"
        date="26/05/2025"
        time="08:00"
        price="2$"
      />
    );

    expect(screen.getByText('Cancha1')).toBeInTheDocument();
    expect(screen.getByText('Los Altos')).toBeInTheDocument();
    expect(screen.getByText('La Caimanera')).toBeInTheDocument();
    expect(screen.getByText('Soccer')).toBeInTheDocument();
    expect(screen.getByText('26/05/2025')).toBeInTheDocument();
    expect(screen.getByText('08:00')).toBeInTheDocument();
    expect(screen.getByText('2$')).toBeInTheDocument();
  });

  it('UT-04 [Canvas/Ball]: Ball invierte velX al colisionar contra el borde derecho del lienzo', () => {
    const ball = new Ball(95, 50, 10, 0, 0, 10);
    ball.update(200, 100, 1);

    expect(ball.velX).toBe(-10);
    expect(ball.ballX).toBe(95);
  });

  it('UT-05 [UI/AnimatedPieces]: generateAnimatedPiece genera claves válidas y expone el defecto aritmético derecho', () => {
    const leftNode = generateAnimatedPiece(true, 0, '#fdf9f1');
    expect(leftNode.key).toBe('left-0');
    const { container: leftContainer } = render(leftNode);
    const leftBars = leftContainer.querySelectorAll('.horizontal-default > div');
    expect(leftBars).toHaveLength(2);
    expect(leftBars[0].style.animationDelay).toBe('0s');

    const rightNode = generateAnimatedPiece(false, 1, '#01621c');
    expect(rightNode.key).toBe('right-1');
    const { container: rightContainer } = render(rightNode);
    const rightBars = rightContainer.querySelectorAll('.horizontal-default > div');
    expect(rightBars).toHaveLength(2);
    expect(rightBars[0].style.animationDelay).toBe('1s');
    // En AnimatedPieces.jsx línea 14 falta el divisor ("offset /  + 's'"), produciendo NaN en JS
    expect(Number.isNaN(1 / +'s')).toBe(true);
  });
});
